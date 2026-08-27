/**
 * =============================================================================
 * ksConverter.js — TyranoScript(.ks) → Valita Engine 转换器
 * =============================================================================
 *
 * 该模块将 Tyrano 的 KAG 脚本（.ks）完整解析为 KS 语法树，并转换成 Valita
 * 引擎可直接执行的指令数组（instruction array）或可运行的 JS 脚本（scriptGen
 * 链式 API）。
 *
 * KSConverter — TyranoScript (.ks) → Valita Engine converter.
 * Parses a KAG script into a full KS syntax tree, then converts it into either
 * a Valita instruction array (consumed by the engine) or runnable JS source
 * code (using the scriptGen chainable API).
 *
 * 用法 (Usage):
 *   const out = KSConverter.convert(ksText);
 *   const instrs = KSConverter.toInstructions(ksText);
 *   const code   = KSConverter.toScript(ksText);
 *   const tree   = KSConverter.parse(ksText);
 *
 * 设计要点 (Design notes):
 *   - 解析阶段与转换阶段分离：parse() 产出语法树，convert* 基于语法树生成目标。
 *     Parsing and conversion are separated: parse() yields the tree; convert*
 *     builds targets from it.
 *   - 每个 Tyrano 标签都能映射到至少一个 Valita 指令或显式占位（不会丢节点）。
 *     Every Tyrano tag maps to at least one Valita instruction or an explicit
 *     placeholder, so no KS node is silently dropped.
 *   - 条件分支 if/elsif/else/endif 通过合成标签翻译为 ifcond 指令。
 *     Conditional blocks are translated into ifcond via synthetic labels.
 * =============================================================================
 */
(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory();
    } else {
        root.KSConverter = factory();
    }
})(typeof self !== 'undefined' ? self : this, function () {

    'use strict';

    // 跨文件全局宏表：用于跨场景复用宏定义（如 system/builder.ks 定义的宏）。
    // Cross-file global macro table: reuse macro definitions across scenarios
    // (e.g. macros defined in system/builder.ks).
    var GLOBAL_MACROS = {};

    // 注册跨文件宏定义：解析 ks 文本，收集其中的 [macro name=...]...[endmacro] 定义。
    // Register cross-file macros: parse a ks text and collect its macro definitions.
    function registerMacros(ksText) {
        var tree = parse(ksText);
        for (var i = 0; i < tree.length; i++) {
            if (tree[i].type === 'macro' && tree[i].name) {
                GLOBAL_MACROS[tree[i].name] = tree[i].body;
            }
        }
    }

    // -------------------------------------------------------------------------
    // 小工具 (helpers)
    // -------------------------------------------------------------------------

    // 去除参数值外侧的引号 / Strip surrounding quotes from a param value
    function stripQuotes(v) {
        if (typeof v !== 'string') return v;
        const s = v.trim();
        if ((s[0] === '"' && s[s.length - 1] === '"') ||
            (s[0] === "'" && s[s.length - 1] === "'")) {
            return s.slice(1, -1);
        }
        return s;
    }

    // 解析数字 / Parse to number (falls back to default)
    function num(v, def) {
        if (v === undefined || v === null || v === '') return def;
        const n = parseFloat(String(v).replace(/px|%/g, ''));
        return isNaN(n) ? def : n;
    }

    // 解析布尔 / Parse to boolean
    function bool(v, def) {
        if (v === undefined || v === null || v === '') return def;
        return String(v).toLowerCase() === 'true' || String(v) === '1';
    }

    // 安全转义 JS 字符串字面量 / Escape a JS string literal
    function jsStr(v) {
        if (v === undefined || v === null) return "''";
        return "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '') + "'";
    }

    // 将对象/数组序列化为 JS 字面量（仅处理简单值）
    // Serialize a plain object/array to a JS literal (simple values only)
    function jsObj(obj) {
        if (Array.isArray(obj)) {
            if (obj.length === 0) return '[]';
            const items = obj.map(function (v) {
                if (typeof v === 'string') return jsStr(v);
                if (typeof v === 'boolean') return v;
                if (typeof v === 'number') return v;
                if (v && typeof v === 'object') return jsObj(v);
                return JSON.stringify(v);
            });
            return '[ ' + items.join(', ') + ' ]';
        }
        if (!obj || Object.keys(obj).length === 0) return '{}';
        const parts = [];
        for (const k of Object.keys(obj)) {
            const v = obj[k];
            if (typeof v === 'string') parts.push(k + ': ' + jsStr(v));
            else if (typeof v === 'boolean') parts.push(k + ': ' + v);
            else if (typeof v === 'number') parts.push(k + ': ' + v);
            else if (v && typeof v === 'object') parts.push(k + ': ' + jsObj(v));
            else parts.push(k + ': ' + JSON.stringify(v));
        }
        return '{ ' + parts.join(', ') + ' }';
    }

    // 将 map_face 形式的字符串/对象解析为 { faceName: url } 映射
    // Parse a map_face string/object into a { faceName: url } map
    function parseFaceMap(raw) {
        const out = {};
        if (!raw) return out;
        if (typeof raw === 'object') {
            for (const k of Object.keys(raw)) out[k] = raw[k];
            return out;
        }
        const s = String(raw).trim();
        if (s[0] === '{') {
            try {
                const o = JSON.parse(s);
                for (const k of Object.keys(o)) out[k] = o[k];
            } catch (e) {
                // 退化为 key:value,key:value 形式 / fall back to key:value pairs
                parsePairList(s.replace(/[{}]/g, ''), out);
            }
        } else {
            parsePairList(s, out);
        }
        return out;
    }

    function parsePairList(s, out) {
        s.split(',').forEach(function (pair) {
            const idx = pair.indexOf(':');
            if (idx < 0) return;
            const k = pair.slice(0, idx).trim();
            const v = pair.slice(idx + 1).trim();
            if (k) out[k] = stripQuotes(v);
        });
    }

    // -------------------------------------------------------------------------
    // 阶段一：解析 KS 为语法树 (Stage 1: parse KS into a syntax tree)
    // -------------------------------------------------------------------------
    //
    // 节点类型 (Node types):
    //   { type:'comment' }                        ; 或 /* */ 注释
    //   { type:'label', name }                    *label
    //   { type:'speaker', name, face }            #name:face  设定后续台词说话人
    //   { type:'text', name, face, segments }     对白文本行（含行内标签）
    //       segments: [{kind:'text', value} | {kind:'tag', tag, pm}]
    //   { type:'tag', tag, pm }                   @tag 或 [tag] 独立标签行
    //   { type:'raw', line }                      无法识别的原样行（保留以不丢信息）

    function parse(ksText) {
        const tree = [];
        if (!ksText) return tree;

        // 预处理：移除块注释 /* ... */ / Strip block comments
        let src = String(ksText).replace(/\/\*[\s\S]*?\*\//g, function () {
            return '\n';
        });

        const lines = src.split(/\r?\n/);
        let macro = null;      // 当前正在收集的宏 { name, body }
        let iscript = null;    // 当前正在收集的内联脚本代码行数组

        for (let i = 0; i < lines.length; i++) {
            let line = lines[i];
            const trimmed = line.trim();
            if (trimmed === '') continue;

            // [endscript] 结束内联脚本 / end of inline script
            if (/^\[endscript\]/.test(trimmed)) {
                if (iscript !== null) {
                    // 宏体内的 iscript 归属宏体，而非顶层。
                    // An iscript inside a macro belongs to the macro body.
                    if (macro) macro.body.push({type: 'script', code: iscript.join('\n')});
                    else tree.push({type: 'script', code: iscript.join('\n')});
                    iscript = null;
                }
                continue;
            }

            // [iscript] 开始内联脚本（其间为 JS 代码，不当作对白）
            // [iscript] start of inline script (contents are JS, not dialogue).
            if (/^\[iscript\]/.test(trimmed)) {
                iscript = [];
                continue;
            }

            // 内联脚本体：逐行收集原始代码 / inline script body: collect raw lines
            if (iscript !== null) {
                iscript.push(line);
                continue;
            }

            // [endmacro] 结束宏定义 / end of macro definition
            if (/^\[endmacro\b/.test(trimmed)) {
                macro = null;
                continue;
            }

            // [macro name="xxx"] 开始宏定义 / start of macro definition
            if (/^\[macro\b/.test(trimmed)) {
                const m = trimmed.match(/name\s*=\s*["']([^"']+)["']/);
                const name = m ? m[1] : '';
                macro = {name: name, body: []};
                tree.push({type: 'macro', name: name, body: macro.body});
                continue;
            }

            // 解析单行节点（返回数组，speaker 同行文本会返回 2 个节点）
            // Parse a single line into nodes (array; speaker + same-line text yields 2).
            const nodes = parseSingleNode(line);
            if (!nodes || nodes.length === 0) continue;

            if (macro) {
                // 宏体内的节点收集到宏 body，不进入顶层
                // Nodes inside a macro go to the macro body, not the top level.
                for (const n of nodes) macro.body.push(n);
            } else {
                for (const n of nodes) tree.push(n);
            }
        }

        return tree;
    }

    // 解析单行 -> 节点数组（供 parse 顶层与宏体复用）
    // Parse one line -> node array (shared by parse top-level and macro bodies).
    function parseSingleNode(line) {
        const trimmed = line.trim();
        if (trimmed === '') return [];

        // 行内注释（; 仅在行首）/ Line comment (; at line start only)
        if (trimmed[0] === ';') {
            return [{type: 'comment', text: trimmed.slice(1).trim()}];
        }

        // 标签 / Label
        if (trimmed[0] === '*') {
            // 形如 *label[call] 或 *label
            let name = trimmed.slice(1);
            const br = name.indexOf('[');
            let callArg = null;
            if (br >= 0) {
                const m = name.slice(br).match(/^\[([^\]]*)\]/);
                if (m) callArg = m[1];
                name = name.slice(0, br);
            }
            return [{type: 'label', name: name, call: callArg}];
        }

        // 说话人声明 / Speaker declaration (#name:face)
        if (trimmed[0] === '#') {
            const body = trimmed.slice(1);
            let name = '';
            let face = '';
            let rest = '';
            const ci = body.indexOf(':');
            if (ci >= 0) {
                name = body.slice(0, ci).trim();
                const after = body.slice(ci + 1).trim();
                const sp = after.indexOf(' ');
                if (sp < 0) {
                    face = after;
                } else {
                    face = after.slice(0, sp).trim();
                    rest = after.slice(sp + 1).trim();
                }
            } else {
                name = body.trim();
            }
            const out = [{type: 'speaker', name: name, face: face}];
            // 部分脚本把对白直接写在 #name:face 之后，作为同一行文本
            if (rest) {
                out.push({type: 'text', name: name, face: face, segments: parseInline(rest)});
            }
            return out;
        }

        // @tag 形式 / @tag form
        if (trimmed[0] === '@') {
            return [parseTagLine(trimmed.slice(1))];
        }

        // [tag ...] 整行标签形式（Tyrano 主要语法）/ [tag ...] whole-line tag form
        // 若整行以 [ 开头且以 ] 结尾，视为独立标签节点，而非内联文本。
        // A whole-line [tag ...] is an independent tag node, not inline text.
        if (trimmed[0] === '[' && trimmed[trimmed.length - 1] === ']') {
            // 支持一行多个标签：[cm][clearfix]（Tyrano 允许连续标签）。
            // Support multiple tags on one line ([cm][clearfix]).
            const segs = parseInline(trimmed);
            let hasText = false;
            for (const seg of segs) {
                if (seg.kind === 'text' && seg.value.trim() !== '') {
                    hasText = true;
                    break;
                }
            }
            if (!hasText) {
                const tags = [];
                for (const seg of segs) {
                    if (seg.kind === 'tag') tags.push({type: 'tag', tag: seg.tag, pm: seg.pm || {}});
                }
                if (tags.length) return tags;
            }
            const inner = trimmed.slice(1, trimmed.length - 1);
            const sp = inner.search(/\s/);
            let tag, rest;
            if (sp < 0) {
                tag = inner;
                rest = '';
            } else {
                tag = inner.slice(0, sp);
                rest = inner.slice(sp + 1);
            }
            return [{type: 'tag', tag: tag, pm: parseParams(rest)}];
        }

        // 普通对白文本 / Plain dialogue text (may contain inline [tag])
        return [{type: 'text', name: '', face: '', segments: parseInline(line)}];
    }

    // 解析 @tag 行（@tag pm=val pm=val）/ Parse an @tag line into {type:'tag', tag, pm}
    function parseTagLine(body) {
        const sp = body.search(/\s/);
        let tag, rest;
        if (sp < 0) {
            tag = body;
            rest = '';
        } else {
            tag = body.slice(0, sp);
            rest = body.slice(sp + 1);
        }
        const pm = parseParams(rest);
        return {type: 'tag', tag: tag, pm: pm};
    }

    // 解析参数列表 pm=val / Parse a param list into an object.
    // 支持三种值形式：带引号字符串、{} / [] 平衡结构（如 map_face 的 JSON）、裸值。
    // Supports: quoted strings, balanced {} / [] structures (e.g. map_face JSON), bare tokens.
    function parseParams(rest) {
        const pm = {};
        if (!rest) return pm;
        let i = 0;
        const n = rest.length;

        function skipWs() {
            while (i < n && /\s/.test(rest[i])) i++;
        }

        function readKey() {
            let s = '';
            while (i < n && /[A-Za-z0-9_\.]/.test(rest[i])) {
                s += rest[i];
                i++;
            }
            return s;
        }

        function readValue() {
            skipWs();
            if (rest[i] === '"' || rest[i] === "'") {
                const q = rest[i];
                i++;
                let s = '';
                while (i < n && rest[i] !== q) {
                    if (rest[i] === '\\' && i + 1 < n) {
                        s += rest[i + 1];
                        i += 2;
                    } else {
                        s += rest[i];
                        i++;
                    }
                }
                i++; // 跳过结束引号 / skip closing quote
                return s;
            }
            if (rest[i] === '{' || rest[i] === '[') {
                const open = rest[i], close = open === '{' ? '}' : ']';
                let depth = 0, s = '';
                while (i < n) {
                    const ch = rest[i];
                    s += ch;
                    if (ch === open) depth++;
                    else if (ch === close) {
                        depth--;
                        if (depth === 0) {
                            i++;
                            break;
                        }
                    }
                    i++;
                }
                return s;
            }
            let s = '';
            while (i < n && !/\s/.test(rest[i]) && rest[i] !== '=') {
                s += rest[i];
                i++;
            }
            return s;
        }

        while (i < n) {
            skipWs();
            if (i >= n) break;
            // Tyrano 通配参数：[tag * key=val] 中的 * 表示继承宏参数 mp。
            // 消费 * 并记为 pm['*'] = ''（后续 convertEntity 会据此继承）。
            // Tyrano wildcard: "*" in [tag * key=val] means inherit macro params (mp).
            if (rest[i] === '*') {
                pm['*'] = '';
                i++;
                continue;
            }
            const key = readKey();
            // 防御：readKey 未消费任何字符（遇到无法识别的符号）时前进一位，避免死循环。
            // Defensive: if readKey consumed nothing (unknown symbol), advance to avoid an infinite loop.
            if (key === '' && i < n && rest[i] !== '=') {
                i++;
                continue;
            }
            skipWs();
            if (rest[i] === '=') {
                i++; // 跳过 =
                const v = readValue();
                pm[key] = v;
            } else {
                // 形如裸标志（无值）记为空串 / bare flag without value
                pm[key] = '';
            }
        }
        return pm;
    }

    // 解析文本行中的行内标签 [tag pm=val] / Parse inline [tag] within a text line
    function parseInline(text) {
        const segments = [];
        let buf = '';
        let i = 0;
        while (i < text.length) {
            const ch = text[i];
            if (ch === '[') {
                // 先把已累积的纯文本压入 / flush accumulated plain text
                if (buf) {
                    segments.push({kind: 'text', value: buf});
                    buf = '';
                }
                const end = text.indexOf(']', i);
                if (end < 0) {
                    buf += text.slice(i);
                    break;
                }
                const inner = text.slice(i + 1, end).trim();
                const sp = inner.search(/\s/);
                let tag, rest;
                if (sp < 0) {
                    tag = inner;
                    rest = '';
                } else {
                    tag = inner.slice(0, sp);
                    rest = inner.slice(sp + 1);
                }
                segments.push({kind: 'tag', tag: tag, pm: parseParams(rest)});
                i = end + 1;
            } else {
                buf += ch;
                i++;
            }
        }
        if (buf) segments.push({kind: 'text', value: buf});
        return segments;
    }

    // -------------------------------------------------------------------------
    // 阶段二：转换语法树为 Valita 指令 (Stage 2: convert tree → Valita instructions)
    // -------------------------------------------------------------------------

    function Instruction(type, extra) {
        const o = {type: type};
        if (extra) for (const k of Object.keys(extra)) o[k] = extra[k];
        return o;
    }

    // 角色注册表（解析期累加，用于 chara_show 时生成 regCharacter）
    // Character registry (accumulated during parsing), used to emit regCharacter
    // before the first showChar / chara_mod of a character.
    function makeCtx() {
        return {
            characters: {},     // name -> { displayName, faces:{}, color, registered:false }
            lastFace: {},        // name -> last applied face (避免重复 setCharFace)
            currentName: '',     // 当前说话人（由 # 行维护）
            currentFace: '',     // 当前表情
            ifStack: [],         // if/elsif/else/endif 合成标签栈
            autoId: 0,           // 合成标签计数器
            warnings: []         // 无法完全映射的标签记录
        };
    }

    // 记录一次角色注册（生成 regCharacter 指令，立即注册而非缓冲）
    // Emit a character registration. regCharacter registers immediately, so we
    // invoke it via the engine's eval instruction (no engine change required).
    function regCharacterInstr(ctx, name) {
        const c = ctx.characters[name] || {displayName: name, faces: {}, color: ''};
        ctx.characters[name] = c;
        const status = Object.keys(c.faces).map(function (f) {
            return {name: f, url: c.faces[f]};
        });
        const options = {status: status};
        if (c.displayName) options.displayName = c.displayName;
        if (c.color) options.color = c.color;
        // 通过 eval 立即调用 regCharacter（scriptGen 全局函数）
        // Invoke regCharacter immediately via eval (a global from scriptGen)
        const code = 'regCharacter(' + jsStr(name) + ', ' + jsObj(options) + ');';
        return Instruction('eval', {code: code});
    }

    // 确保某角色已注册（仅首次生成 regCharacter 指令）
    // Ensure a character is registered (emit regCharacter only the first time).
    function ensureReg(ctx, name) {
        const c = ctx.characters[name];
        if (!c || !c.registered) {
            if (c) c.registered = true;
            else {
                ctx.characters[name] = {displayName: name, faces: {}, color: '', registered: true};
            }
            return [regCharacterInstr(ctx, name)];
        }
        return [];
    }

    // 标签名清理（KS 标签可能含非法 JS 标识符字符）/ Sanitize a label name
    function cleanLabel(name) {
        // 动态标签（&expr 求值）保持原样，由引擎运行时求值后再匹配。
        // Dynamic label (&expr) is kept as-is; the engine evaluates it at runtime.
        if (name && typeof name === 'object' && name.__dyn !== undefined) return name;
        // 去掉前导 *，使 *start 与 label 定义（已去 *）保持一致
        // Strip the leading '*', so *start matches the label definition (already stripped).
        return String(name).replace(/^\*/, '').replace(/[^\w]/g, '_');
    }

    // 将参数值中的 &expr（运行时求值，非 &mp. 宏参数）包装为 {__dyn: expr}，
    // 由引擎在运行时通过 evalExpr 求值。用于 &sf.xxx / &tf.xxx / &'expr' 等。
    // Wraps &expr params (runtime eval, not &mp. macro params) as {__dyn: expr},
    // evaluated by the engine via evalExpr at runtime.
    function wrapDynamicPm(pm) {
        const out = {};
        for (const k of Object.keys(pm || {})) {
            const v = pm[k];
            if (typeof v === 'string' && v[0] === '&' && !/^&mp\./.test(v)) {
                out[k] = {__dyn: v.slice(1).trim()};
            } else {
                out[k] = v;
            }
        }
        return out;
    }

    // —— 条件分支处理 (if/elsif/else/endif -> ifcond) ——
    function openIf(ctx, cond) {
        const elseName = 'kvc_if_' + (ctx.autoId++) + '_else';
        const endName = 'kvc_if_' + (ctx.autoId++) + '_end';
        ctx.ifStack.push({elseName: elseName, endName: endName, elseEmitted: false});
        // ifcond: 满足则顺序执行(then.exec)，否则跳到 else 标签
        return [Instruction('if', {
            cond: cond,
            then: {exec: true},
            else: {jump: elseName}
        })];
    }

    function midElsif(ctx, cond) {
        const top = ctx.ifStack[ctx.ifStack.length - 1];
        if (!top) return [];
        // 跳过 then 分支剩余部分，跳到 end
        const out = [Instruction('jump', {label: top.endName})];
        out.push(Instruction('label', {name: top.elseName}));
        const newElse = 'kvc_if_' + (ctx.autoId++) + '_else';
        out.push(Instruction('if', {
            cond: cond,
            then: {exec: true},
            else: {jump: newElse}
        }));
        top.elseName = newElse;
        top.elseEmitted = false;
        return out;
    }

    function midElse(ctx) {
        const top = ctx.ifStack[ctx.ifStack.length - 1];
        if (!top) return [];
        const out = [Instruction('jump', {label: top.endName})];
        out.push(Instruction('label', {name: top.elseName}));
        top.elseEmitted = true;
        return out;
    }

    function closeIf(ctx) {
        const top = ctx.ifStack.pop();
        if (!top) return [];
        const out = [];
        if (!top.elseEmitted) out.push(Instruction('label', {name: top.elseName}));
        out.push(Instruction('label', {name: top.endName}));
        return out;
    }

    // 构建 glink/link 按钮的完整样式参数对象。
    // Builds the full style param object for a glink/link button.
    function buildGlinkOptions(pm) {
        const o = {};
        if (pm.text !== undefined) o.text = pm.text;
        if (pm.target) o.target = cleanLabel(pm.target);
        if (pm.storage) o.storage = pm.storage;
        if (pm.graphic) o.graphic = pm.graphic;
        if (pm.enterimg) o.enterimg = pm.enterimg;
        if (pm.color) o.color = pm.color;
        if (pm.font_color) o.font_color = pm.font_color;
        if (pm.face) o.face = pm.face;
        if (pm.x !== undefined && pm.x !== '') o.x = pm.x;
        if (pm.y !== undefined && pm.y !== '') o.y = pm.y;
        if (pm.width !== undefined) o.width = num(pm.width, 0);
        if (pm.height !== undefined) o.height = num(pm.height, 0);
        if (pm.size !== undefined) o.size = num(pm.size, 0);
        if (pm.bold !== undefined) o.bold = bool(pm.bold, false);
        return o;
    }

    // -------------------------------------------------------------------------
    // 标签映射表 (Tag mapping table)
    //   key: KS 标签名；value: (pm, ctx) => Instruction[] 或单个 Instruction
    //   Keyed by KS tag name; each handler returns an array of instructions.
    // -------------------------------------------------------------------------
    const TAG_MAP = {

        // ---- 角色系统 (Character system) ----
        chara_new: function (pm, ctx) {
            const name = pm.name;
            const c = ctx.characters[name] || {displayName: name, faces: {}, color: ''};
            if (pm.jname) c.displayName = pm.jname;
            if (pm.color) c.color = pm.color;
            // 直接给出 face + storage
            if (pm.face && pm.storage) c.faces[pm.face] = pm.storage;
            else if (pm.storage) c.faces['default'] = pm.storage;
            // map_face 批量映射
            const fm = parseFaceMap(pm.map_face);
            for (const k of Object.keys(fm)) c.faces[k] = fm[k];
            ctx.characters[name] = c;
            // chara_new 可能多次出现（补充表情），总是重新注册以包含最新表情
            // chara_new may appear multiple times (adding faces); always re-register
            c.registered = true;
            return [regCharacterInstr(ctx, name)];
        },
        chara_face: function (pm, ctx) {
            const name = pm.name;
            const c = ctx.characters[name] || {displayName: name, faces: {}, color: ''};
            if (pm.face && pm.storage) c.faces[pm.face] = pm.storage;
            ctx.characters[name] = c;
            c.registered = true;
            return [regCharacterInstr(ctx, name)];
        },
        fuki_chara: function (pm, ctx) {
            // TyranoBuilder 气泡对话样式定义：存到全局，say 时按角色渲染气泡。
            // TyranoBuilder fuki (speech bubble) style: store globally for say rendering.
            const style = {};
            for (const k of ['name', 'left', 'top', 'sippo', 'sippo_left', 'sippo_top',
                'sippo_width', 'sippo_height', 'max_width', 'color', 'opacity',
                'border_size', 'border_color', 'radius', 'font_color', 'font_size',
                'select_fix_width']) {
                if (pm[k] !== undefined) style[k] = pm[k];
            }
            const code = 'window.__fukiStyles = window.__fukiStyles || {}; window.__fukiStyles[' +
                jsStr(style.name) + '] = ' + jsObj(style) + ';';
            return [Instruction('eval', {code: code})];
        },
        chara_show: function (pm, ctx) {
            const name = pm.name;
            const out = pm.storage ? [] : ensureReg(ctx, name);
            const option = {};
            if (pm.face) option.status = pm.face;
            if (pm.storage) option.storage = pm.storage;
            // Tyrano 坐标参数：pos / position / x / y / left / top
            if (pm.pos) option.position = pm.pos;
            if (pm.position) option.position = pm.position;
            if (pm.x !== undefined && pm.x !== '') option.left = pm.x;
            if (pm.y !== undefined && pm.y !== '') option.top = pm.y;
            if (pm.left !== undefined && pm.left !== '') option.left = pm.left;
            if (pm.top !== undefined && pm.top !== '') option.top = pm.top;
            if (pm.width !== undefined && pm.width !== '') option.width = pm.width;
            if (pm.height !== undefined && pm.height !== '') option.height = pm.height;
            if (pm.reflect !== undefined) option.reflect = bool(pm.reflect, false);
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            if (pm.wait !== undefined) option.wait = bool(pm.wait, false);
            if (pm.cross !== undefined) option.cross = bool(pm.cross, false);
            if (pm.costume) option.costume = pm.costume;
            out.push(Instruction('showCharacter', {name: name, option: option}));
            return out;
        },
        chara_hide: function (pm, ctx) {
            const option = {};
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('hideCharacter', {name: pm.name, option: option})];
        },
        chara_hide_all: function (pm, ctx) {
            return [Instruction('hideAllCharacters', {
                time: pm.time !== undefined ? num(pm.time, 0) : 0,
                wait: pm.wait !== undefined ? bool(pm.wait, false) : false
            })];
        },
        chara_mod: function (pm, ctx) {
            const out = pm.storage ? [] : ensureReg(ctx, pm.name);
            const option = {};
            if (pm.face) option.status = pm.face;
            if (pm.storage) option.storage = pm.storage;
            if (pm.pos) option.position = pm.pos;
            if (pm.position) option.position = pm.position;
            if (pm.x !== undefined && pm.x !== '') option.left = pm.x;
            if (pm.y !== undefined && pm.y !== '') option.top = pm.y;
            if (pm.left !== undefined && pm.left !== '') option.left = pm.left;
            if (pm.top !== undefined && pm.top !== '') option.top = pm.top;
            if (pm.width !== undefined && pm.width !== '') option.width = pm.width;
            if (pm.height !== undefined && pm.height !== '') option.height = pm.height;
            if (pm.reflect !== undefined) option.reflect = bool(pm.reflect, false);
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            if (pm.cross !== undefined) option.cross = bool(pm.cross, false);
            if (pm.wait !== undefined) option.wait = bool(pm.wait, false);
            out.push(Instruction('showCharacter', {name: pm.name, option: option}));
            return out;
        },
        chara_move: function (pm, ctx) {
            const option = {};
            if (pm.left !== undefined) option.left = pm.left;
            if (pm.top !== undefined) option.top = pm.top;
            if (pm.width !== undefined) option.width = pm.width;
            if (pm.height !== undefined) option.height = pm.height;
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            if (pm.wait !== undefined) option.wait = bool(pm.wait, false);
            if (pm.anim !== undefined) option.anim = bool(pm.anim, false);
            if (pm.effect) option.effect = pm.effect;
            if (pm.position) option.position = pm.position;
            return [Instruction('moveChar', {name: pm.name, option: option})];
        },
        chara_delete: function (pm, ctx) {
            // 无直接 API：隐藏该角色作为等效清理
            return [Instruction('hideCharacter', {name: pm.name, option: {}})];
        },
        chara_config: function (pm) {
            var code = 'if(typeof applyCharaConfig==="function")applyCharaConfig(' + JSON.stringify(pm) + ');';
            return [Instruction('eval', {code: code})];
        },
        chara_ptext: function (pm, ctx) {
            // 设定后续台词说话人 / set the speaker for subsequent lines
            if (pm.name) {
                ctx.currentName = pm.name;
            }
            if (pm.face) {
                ctx.currentFace = pm.face;
                return [Instruction('charFace', {name: pm.name, face: pm.face, position: 'center'})];
            }
            return [];
        },
        chara_part: function (pm, ctx) {
            // 分层角色部件：按 face 映射收集（best-effort）
            const name = pm.name;
            const c = ctx.characters[name] || {displayName: name, faces: {}, color: ''};
            if (pm.face && pm.storage) c.faces[pm.face] = pm.storage;
            ctx.characters[name] = c;
            return [];
        },
        chara_layer: function () {
            return [];
        },            // 分层容器，忽略 / layered container, ignore

        // ---- 背景系统 (Background system) ----
        bg: function (pm, ctx) {
            const option = {};
            const method = pm.method || 'normal';
            if (method && method !== 'normal') option.method = method;
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            // time 也可写作 storage+time；Tyrano 中 time 为过渡时长
            return [Instruction('bg', {url: pm.storage, option: option})];
        },
        bg2: function (pm, ctx) {
            // 第二背景层：加载到 next 层并切换（近似等价于双层叠加）
            const out = [Instruction('bgNext', {url: pm.storage || ''})];
            out.push(Instruction('bgSwitch', {}));
            return out;
        },
        bg_hide: function () {
            return [];
        },                // 无清除背景 API，忽略 / no clear-bg API, ignore
        bg2_hide: function () {
            return [];
        },
        bg_mode: function () {
            return [];
        },
        bgpos: function (pm, ctx) {
            const option = {};
            if (pm.x !== undefined) option.x = num(pm.x, 0);
            if (pm.y !== undefined) option.y = num(pm.y, 0);
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('moveBg', {option: option})];
        },
        bgpos2: function (pm, ctx) {
            const option = {};
            if (pm.x !== undefined) option.x = num(pm.x, 0);
            if (pm.y !== undefined) option.y = num(pm.y, 0);
            return [Instruction('moveBg', {option: option})];
        },

        // ---- 图像 / 图层 (Image / layers) ----
        image: function (pm, ctx) {
            // Tyrano image 标签：支持 folder/layer/x/y/width/height/visible。
            const option = {};
            if (pm.x !== undefined) option.x = pm.x;
            if (pm.y !== undefined) option.y = pm.y;
            if (pm.width !== undefined) option.width = pm.width;
            if (pm.height !== undefined) option.height = pm.height;
            if (pm.layer !== undefined) option.layer = pm.layer;
            if (pm.page !== undefined) option.page = pm.page;
            if (pm.folder !== undefined) option.folder = pm.folder;
            if (pm.visible !== undefined) option.visible = pm.visible;
            return [Instruction('image', {url: pm.storage || pm.src || '', option: option})];
        },
        image_hide: function (pm) {
            return [Instruction('freeimage', {layer: pm.layer || '0', page: pm.page || 'fore'})];
        },
        layopt: function (pm) {
            // 消息图层可见性 → 引擎对话框显隐
            if (pm.layer === 'message0' || pm.layer === 'message1' || pm.layer === 'message') {
                if (pm.visible === 'false') return [Instruction('hidemessage', {})];
                if (pm.visible === 'true') return [Instruction('showmessage', {})];
            }
            return [];
        },
        lay_cut: function () {
            return [];
        },
        lay_pos: function () {
            return [];
        },
        // Tyrano 消息窗口布局（position）与点击指示器（glyph）：引擎使用默认
        // 对话框与 ▼ 指示器，这里忽略以保持默认 UI 行为。
        // Tyrano message-box layout (position) and click indicator (glyph): the
        // engine uses its own dialog + ▼ indicator; ignore to keep default UI.
        position: function () {
            return [];
        },
        glyph: function () {
            return [];
        },

        // ---- 音频：BGM / SE / Voice (Audio) ----
        playbgm: function (pm, ctx) {
            const option = {};
            if (pm.loop !== undefined) option.loop = bool(pm.loop, true);
            if (pm.volume !== undefined) option.volume = num(pm.volume, 1);
            if (pm.fadein !== undefined) option.fadein = num(pm.fadein, 0);
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('bgm', {url: pm.storage, option: option})];
        },
        bgm: function (pm, ctx) {
            return TAG_MAP.playbgm(pm, ctx);
        },
        bgmopt: function () {
            return [];
        },
        stopbgm: function (pm, ctx) {
            const option = {};
            if (pm.fadeout !== undefined) option.fadeout = num(pm.fadeout, 0);
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('stopBgm', {option: option})];
        },
        bgm_stop: function (pm, ctx) {
            return TAG_MAP.stopbgm(pm, ctx);
        },
        // Tyrano 原生：fadeoutbgm 等价 stopbgm（带淡出）
        // Tyrano native: fadeoutbgm is equivalent to stopbgm (with fade-out).
        fadeoutbgm: function (pm, ctx) {
            const option = {fadeout: true};
            if (pm.fadeout !== undefined) option.fadeout = bool(pm.fadeout, true);
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('stopBgm', {option: option})];
        },
        // Tyrano 原生：xchgbgm = 交叉切换（先淡出旧 BGM，再淡入新 BGM）
        // Tyrano native: xchgbgm = cross-change (fade out old, fade in new).
        xchgbgm: function (pm, ctx) {
            const stopOpt = {fadeout: true};
            if (pm.fadeout !== undefined) stopOpt.fadeout = bool(pm.fadeout, true);
            if (pm.time !== undefined) stopOpt.time = num(pm.time, 0);
            const bgmOpt = {};
            if (pm.loop !== undefined) bgmOpt.loop = bool(pm.loop, true);
            if (pm.volume !== undefined) bgmOpt.volume = num(pm.volume, 1);
            if (pm.fadein !== undefined) bgmOpt.fadein = num(pm.fadein, 0);
            if (pm.time !== undefined) bgmOpt.time = num(pm.time, 0);
            return [
                Instruction('stopBgm', {option: stopOpt}),
                Instruction('bgm', {url: pm.storage, option: bgmOpt})
            ];
        },
        playse: function (pm, ctx) {
            const option = {};
            if (pm.buf !== undefined) option.buf = num(pm.buf, 0);
            if (pm.loop !== undefined) option.loop = bool(pm.loop, false);
            if (pm.volume !== undefined) option.volume = num(pm.volume, 1);
            if (pm.fadein !== undefined) option.fadein = num(pm.fadein, 0);
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('snd', {url: pm.storage, option: option})];
        },
        se: function (pm, ctx) {
            return TAG_MAP.playse(pm, ctx);
        },
        sound: function (pm, ctx) {
            return TAG_MAP.playse(pm, ctx);
        },
        se_stop: function (pm, ctx) {
            const buf = pm.buf !== undefined ? num(pm.buf, undefined) : undefined;
            const option = {};
            if (pm.fadeout !== undefined) option.fadeout = num(pm.fadeout, 0);
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('stopSeCmd', {buf: buf, option: option})];
        },
        stopse: function (pm, ctx) {
            return TAG_MAP.se_stop(pm, ctx);
        },
        allse_stop: function () {
            return [Instruction('stopSeCmd', {buf: undefined, option: {}})];
        },
        playvoice: function (pm, ctx) {
            return [Instruction('voice', {url: pm.storage})];
        },
        voice: function (pm, ctx) {
            return TAG_MAP.playvoice(pm, ctx);
        },
        voice_stop: function () {
            return [Instruction('stopVoice', {})];
        },
        stopvoice: function () {
            return [Instruction('stopVoice', {})];
        },
        stop_all_sound: function () {
            // 停止全部 BGM 与音效 / stop all BGM and SE
            return [Instruction('stopBgm', {option: {}}), Instruction('stopSeCmd', {buf: undefined, option: {}})];
        },

        // ---- 文本 / 对话框 (Text / message box) ----
        text: function (pm, ctx) {
            // [text val=... name=... face=... fix=... wait=...]
            const out = [];
            const name = pm.name || ctx.currentName || '';
            if (pm.face && name) {
                out.push(Instruction('charFace', {name: name, face: pm.face, position: 'center'}));
            }
            const val = pm.val !== undefined ? pm.val : '';
            if (bool(pm.fix, false)) {
                out.push(Instruction('ptext', {text: val, option: {name: name}}));
            } else {
                out.push(Instruction('say', {name: name, text: val, voice: pm.buf || ''}));
            }
            if (pm.wait !== undefined) out.push(Instruction('wait', {duration: num(pm.wait, 0)}));
            return out;
        },
        cm: function () {
            return [Instruction('clearText', {})];
        },   // 清屏
        ct: function () {
            return [Instruction('clearText', {})];
        },
        er: function () {
            return [Instruction('clearText', {})];
        },
        // Tyrano 静态/移动文字（mtext/ptext 同源：显示到静态文字层）。
        // Tyrano static/moving text (mtext/ptext): render to the static text layer.
        mtext: function (pm, ctx) {
            const option = {};
            if (pm.x !== undefined) option.x = pm.x;
            if (pm.y !== undefined) option.y = pm.y;
            if (pm.size !== undefined) option.size = pm.size;
            if (pm.color !== undefined) option.color = pm.color;
            if (pm.bold !== undefined) option.bold = pm.bold;
            if (pm.name !== undefined) option.name = pm.name;
            if (pm.layer !== undefined) option.layer = pm.layer;
            if (pm.wait !== undefined) option.wait = bool(pm.wait, false);
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('mtext', {text: pm.text || '', option: option})];
        },
        ptext: function (pm, ctx) {
            const option = {};
            if (pm.x !== undefined) option.x = pm.x;
            if (pm.y !== undefined) option.y = pm.y;
            if (pm.size !== undefined) option.size = pm.size;
            if (pm.color !== undefined) option.color = pm.color;
            if (pm.bold !== undefined) option.bold = pm.bold;
            if (pm.name !== undefined) option.name = pm.name;
            if (pm.layer !== undefined) option.layer = pm.layer;
            return [Instruction('ptext', {text: pm.text || '', option: option})];
        },
        name: function (pm, ctx) {
            if (pm.char) ctx.currentName = pm.char;
            return [];
        },

        // ---- 等待 / 暂停 (Wait / pause) ----
        wait: function (pm, ctx) {
            // time 以毫秒计 / time is in milliseconds
            return [Instruction('wait', {duration: num(pm.time, num(pm.t, 0))})];
        },
        pause: function () {
            return [Instruction('wait', {duration: 1000})];
        },
        // Tyrano [l]：换行并等待点击（等价 strong_stop + 点击推进）。
        // Tyrano [l]: line break + wait for click.
        l: function () {
            return [Instruction('waitClick', {})];
        },
        // Tyrano [p]：翻页等待点击 / page break + wait for click.
        p: function () {
            return [Instruction('waitClick', {})];
        },
        // Tyrano [r]：换行（不等待，忽略） / line break without waiting (ignored).
        r: function () {
            return [];
        },
        // Tyrano [wt]：等待转场完成 / wait for transition to finish.
        wt: function () {
            return [Instruction('wait', {duration: 0})];
        },
        // Tyrano [wb]：等待按钮 / wait for button (ignored).
        wb: function () {
            return [];
        },
        // Tyrano [wait_bgmovie]：等待背景视频 / wait for background video (ignored).
        wait_bgmovie: function () {
            return [];
        },
        // Tyrano [waitcancel]：取消等待 / cancel wait (ignored).
        waitcancel: function () {
            return [];
        },
        wait_cancel: function () {
            return [];
        },

        // ---- 标签 / 跳转 / 调用 (Label / jump / call) ----
        label: function (pm, ctx) {
            return [Instruction('label', {name: cleanLabel(pm.name || '')})];
        },
        jump: function (pm, ctx) {
            // Tyrano: [jump target=*label] 同文件；[jump storage=x.ks target=*label] 跨文件
            // Tyrano: [jump target=*label] same file; [jump storage=x.ks target=*label] cross-file
            if (pm.storage) {
                return [Instruction('jump', {file: pm.storage, label: cleanLabel(pm.target || '')})];
            }
            return [Instruction('jump', {label: cleanLabel(pm.target || '')})];
        },
        call: function (pm, ctx) {
            // Tyrano call 跳转到外部脚本标签；Valita 以 call 指令处理（保留返回栈）
            // Tyrano call jumps to an external script label; Valita keeps a return stack.
            return [Instruction('call', {file: pm.storage, label: cleanLabel(pm.target || '')})];
        },
        return: function () {
            return [Instruction('return', {})];
        },

        // ---- 条件 (Conditionals) ----
        if: function (pm, ctx) {
            // exp 形如 "f.affinity >= 5"；直接透传给 ifcond
            return openIf(ctx, pm.exp);
        },
        elsif: function (pm, ctx) {
            return midElsif(ctx, pm.exp);
        },
        else: function (pm, ctx) {
            return midElse(ctx);
        },
        endif: function (pm, ctx) {
            return closeIf(ctx);
        },

        // ---- 宏 / 求值 (Macro / eval) ----
        def: function () {
            return [];
        },                     // 宏定义，忽略 / macro def, ignore
        eval: function (pm, ctx) {
            return [Instruction('eval', {code: pm.exp || ''})];
        },
        ignore: function () {
            return [];
        },                  // 忽略块开始 / ignore block start
        endignore: function () {
            return [];
        },               // 忽略块结束 / ignore block end

        // ---- 转场 / 遮罩 / 闪屏 (Transition / mask / flash) ----
        trans: function (pm, ctx) {
            const option = {};
            const method = pm.method || pm.storage || 'crossfade';
            option.method = method;
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('bg', {url: pm.storage_bg || '', option: option})];
        },
        mask: function (pm, ctx) {
            const option = {};
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            if (pm.opacity !== undefined) option.opacity = num(pm.opacity, 1);
            return [Instruction('mask', {color: pm.color || '#000000', option: option})];
        },
        mask_off: function (pm, ctx) {
            const option = {};
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('maskOff', {option: option})];
        },
        fadein: function (pm, ctx) {
            const option = {};
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('mask', {color: '#000000', option: option})];
        },
        fadeout: function (pm, ctx) {
            const option = {};
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('maskOff', {option: option})];
        },
        flash: function (pm, ctx) {
            // 白屏闪烁：遮罩后短暂等待再移除（近似）
            const out = [Instruction('mask', {color: '#ffffff', option: {time: num(pm.time, 0) || 0}})];
            out.push(Instruction('wait', {duration: 120}));
            out.push(Instruction('maskOff', {option: {}}));
            return out;
        },

        // ---- 屏幕震动 / 抖动 (Screen shake) ----
        quake: function (pm, ctx) {
            const option = {};
            if (pm.count !== undefined) option.count = num(pm.count, 0);
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            if (pm.hmax !== undefined) option.hmax = num(pm.hmax, 0);
            if (pm.vmax !== undefined) option.vmax = num(pm.vmax, 0);
            return [Instruction('quake', {option: option})];
        },
        quake_exit: function () {
            return [];
        },
        shake: function (pm, ctx) {
            // 角色抖动（shake name=...）/ character shake
            const option = {};
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            if (pm.count !== undefined) option.count = num(pm.count, 0);
            return [Instruction('shakeChar', {name: pm.name, option: option})];
        },

        // ---- 效果 (Effects) ----
        effect: function (pm, ctx) {
            const options = {};
            if (pm.glay !== undefined) options.intensity = num(pm.glay, 0);
            return [Instruction('effect', {effect: pm.name || 'glitch', options: options})];
        },
        // 卡通/漫画分镜等复杂效果暂以注释占位 / complex comic effects left as placeholder
        cartoon: function (pm, ctx) {
            ctx.warnings.push('cartoon: 复杂漫画分镜效果未直接映射，已忽略 (complex comic effect ignored)');
            return [];
        },

        // ---- 标题 / 菜单 (Title / menu) ----
        title: function (pm, ctx) {
            const option = {};
            if (pm.storage) option.background = pm.storage;
            // Tyrano 的 title 常在外部配置菜单；此处仅设置背景
            return [Instruction('title', {option: option})];
        },
        title_start: function () {
            return [];
        },
        title_config: function () {
            return [];
        },

        // ---- 链接 / 选择 (Link / choice) ----
        link: function (pm, ctx) {
            // link 纯文字链接：转换为图片+文字按钮（无图）。点击跳转 target。
            // link plain text link -> image+text button (no graphic). Jumps to target.
            const o = buildGlinkOptions(pm);
            return [Instruction('glink', {options: o})];
        },
        glink: function (pm, ctx) {
            // glink 图片+文字按钮：保留 graphic/enterimg/color/font_color/x/y/size。
            // glink image+text button: keep graphic/enterimg/color/font_color/x/y/size.
            const o = buildGlinkOptions(pm);
            return [Instruction('glink', {options: o})];
        },
        button: function (pm, ctx) {
            const options = {};
            if (pm.graphic) options.graphic = pm.graphic;
            if (pm.enterimg) options.enterimg = pm.enterimg;
            if (pm.activeimg) options.activeimg = pm.activeimg;
            if (pm.clickimg) options.clickimg = pm.clickimg;
            if (pm.folder) options.folder = pm.folder;
            if (pm.fix !== undefined) options.fix = bool(pm.fix, false);
            if (pm.visible !== undefined) options.visible = bool(pm.visible, true);
            if (pm.hint) options.hint = pm.hint;
            if (pm.x !== undefined) options.x = num(pm.x, 0);
            if (pm.y !== undefined) options.y = num(pm.y, 0);
            if (pm.width !== undefined) options.width = num(pm.width, 0);
            if (pm.height !== undefined) options.height = num(pm.height, 0);
            if (pm.target) options.target = cleanLabel(pm.target);
            if (pm.storage) options.storage = pm.storage;
            if (pm.role) options.role = pm.role;
            if (pm.name) options.name = pm.name;
            return [Instruction('button', {options: options})];
        },

        // ---- 视频 / Web (Video / web) ----
        movie: function (pm, ctx) {
            const option = {url: pm.storage};
            if (pm.loop !== undefined) option.loop = bool(pm.loop, false);
            if (pm.skip !== undefined) option.skip = bool(pm.skip, true);
            if (pm.volume !== undefined) option.volume = num(pm.volume, 100);
            return [Instruction('video', {option: option})];
        },
        video: function (pm, ctx) {
            const option = {url: pm.storage};
            if (pm.loop !== undefined) option.loop = bool(pm.loop, false);
            if (pm.skip !== undefined) option.skip = bool(pm.skip, true);
            if (pm.volume !== undefined) option.volume = num(pm.volume, 100);
            return [Instruction('video', {option: option})];
        },
        stopvideo: function () {
            return [Instruction('stopVideo', {})];
        },
        // Tyrano 原生：背景视频（bgmovie）与停止（stop_bgmovie / stopbgmovie）
        // Tyrano native: background video (bgmovie) and its stop tag.
        bgmovie: function (pm, ctx) {
            const option = {url: pm.storage};
            if (pm.loop !== undefined) option.loop = bool(pm.loop, false);
            if (pm.volume !== undefined) option.volume = num(pm.volume, 0);
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('bgmovie', {url: pm.storage, option: option})];
        },
        stop_bgmovie: function (pm, ctx) {
            const option = {};
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('bgmovieOff', {option: option})];
        },
        stopbgmovie: function (pm, ctx) {
            return TAG_MAP.stop_bgmovie(pm, ctx);
        },
        web: function (pm, ctx) {
            const html = '<iframe src="' + (pm.storage || '') + '" style="position:absolute;inset:0;width:100%;height:100%;border:0;"></iframe>';
            return [Instruction('setCustomUI', {html: html, option: {block: true}})];
        },

        // ---- 相机 / 镜头 (Camera / lens) ----
        camera: function (pm, ctx) {
            const option = {};
            if (pm.x !== undefined) option.x = num(pm.x, 0);
            if (pm.y !== undefined) option.y = num(pm.y, 0);
            if (pm.zoom !== undefined) option.scale = num(pm.zoom, 1);
            if (pm.rot !== undefined) option.rot = num(pm.rot, 0);
            return [Instruction('cameraMove', {option: option})];
        },
        camera_scale: function (pm, ctx) {
            return [Instruction('cameraMove', {option: {scale: num(pm.zoom, 1)}})];
        },
        camera_effect: function (pm, ctx) {
            const option = {};
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('quake', {option: option})];
        },
        camera_shake: function (pm, ctx) {
            return [Instruction('quake', {option: {}})];
        },
        focus: function () {
            return [];
        },
        zoom: function (pm, ctx) {
            const option = {};
            if (pm.zoom !== undefined) option.scale = num(pm.zoom, 1);
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('lens', {option: option})];
        },
        scroll: function (pm, ctx) {
            const option = {};
            if (pm.x !== undefined) option.x = num(pm.x, 0);
            if (pm.y !== undefined) option.y = num(pm.y, 0);
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            return [Instruction('moveBg', {option: option})];
        },
        scroll2: function (pm, ctx) {
            return TAG_MAP.scroll(pm, ctx);
        },
        lens: function (pm, ctx) {
            const option = {};
            if (pm.reset !== undefined && bool(pm.reset, false)) option.reset = true;
            if (pm.color) option.color = pm.color;
            return [Instruction('lens', {option: option})];
        },
        lens_color: function (pm, ctx) {
            return [Instruction('lens', {option: {color: pm.color || '#000000'}})];
        },

        // ---- 动画 (Animation) ----
        anim: function (pm, ctx) {
            // Tyrano anim name=... 直接透传为自定义动画
            return [Instruction('anim', {name: pm.name || '', anim: pm.name || '', options: {}})];
        },
        chara_anim: function (pm, ctx) {
            return [Instruction('anim', {name: pm.name, anim: pm.anim || '', options: {}})];
        },
        // Tyrano 关键帧动画（keyframe/frame/endkeyframe/kanim）。
        // 本引擎未实现完整 CSS keyframe 系统，这里做简化映射：
        //   - keyframe/frame/endkeyframe 仅记录定义（不产出指令，由 kanim 消费）。
        //   - kanim 主要用于 tb_chara_shake，故映射为角色抖动 shakeChar。
        // Tyrano keyframe animation is simplified: definitions are recorded and
        // kanim (used by tb_chara_shake) maps to the native shakeChar.
        keyframe: function (pm, ctx) {
            return [];
        },
        endkeyframe: function () {
            return [];
        },
        frame: function (pm, ctx) {
            return [];
        },
        kanim: function (pm, ctx) {
            const option = {};
            if (pm.count !== undefined) option.count = num(pm.count, 0);
            if (pm.time !== undefined) option.time = num(pm.time, 0);
            if (pm.name) return [Instruction('shakeChar', {name: pm.name, option: option})];
            return [Instruction('anim', {name: pm.layer || '', anim: pm.keyframe || '', options: option})];
        },

        // ---- 系统 / 杂项 (System / misc) ----
        // [s] 停止等待：等待用户点击后推进（Tyrano strong_stop 语义）。
        // [s] stop-wait: block until user click (Tyrano strong_stop semantics).
        s: function () {
            return [Instruction('waitClick', {})];
        },
        commit: function () {
            return [];
        },
        textbox_show: function () {
            return [];
        },
        textbox_hide: function () {
            return [];
        },
        skip: function () {
            return [];
        },
        skipstart: function () {
            return [];
        },
        stopskip: function () {
            return [];
        },
        autostart: function () {
            return [];
        },
        autostop: function () {
            return [];
        },
        history: function () {
            return [];
        },
        history_close: function () {
            return [];
        },
        sleepmode: function () {
            return [];
        },
        awakesleep: function () {
            return [];
        },
        freeze: function () {
            return [];
        },
        freezed: function () {
            return [];
        },
        sstitle: function () {
            return [];
        },
        // Tyrano 原生：sleepgame 暂停主流程并打开子场景（自定义页面），awakegame 恢复。
        // Tyrano native: sleepgame suspends the main flow and opens a sub-scenario
        // (custom page); awakegame resumes the main flow.
        sleepgame: function (pm, ctx) {
            return [Instruction('sleepgame', {
                file: pm.storage || '',
                label: cleanLabel(pm.target || '')
            })];
        },
        awakegame: function () {
            return [Instruction('awakegame', {})];
        },
        // Tyrano 原生：预加载资源（首屏 / 后台）。
        // Tyrano native: preload assets (first-screen / background).
        preload: function (pm, ctx) {
            const url = pm.storage || pm.url || '';
            return [Instruction('preload', {first: url ? [url] : [], rest: []})];
        },
        // Tyrano 插件（主题/规则等）：Valita 引擎不加载 Tyrano 插件二进制，
        // 仅记录告警并忽略，避免中断流程。主题 UI 兼容在后续阶段处理。
        // Tyrano plugins (themes/rules): the Valita engine does not load Tyrano
        // plugin binaries; log a warning and skip to avoid blocking the flow.
        plugin: function (pm, ctx) {
            // 生成 plugin 指令：引擎异步加载插件 init.ks 并注册其宏（如 add_theme_button）。
            // Emits a plugin instruction: the engine loads the plugin's init.ks and
            // registers its macros (e.g. add_theme_button).
            return [Instruction('plugin', {name: pm.name || ''})];
        },
        // 主题插件注入的宏（add_theme_button 等）：若插件已加载则由其定义；
        // 此处提供默认实现：生成标准 role 按钮，保证插件未加载时功能可用。
        // Theme-plugin macros: defined by the plugin when loaded; this fallback
        // generates standard role buttons so the game remains functional.
        add_theme_button: function () {
            const btns = [
                { role: 'auto',    x: 825,  y: 475 },
                { role: 'skip',    x: 880,  y: 475 },
                { role: 'backlog', x: 935,  y: 475 },
                { role: 'menu',    x: 990,  y: 475 },
                { role: 'window',  x: 1045, y: 475 },
            ];
            return btns.map(function (b) {
                return Instruction('button', { options: { role: b.role, x: b.x, y: b.y, fix: 'true' } });
            });
        },
        // 加载外部 CSS / JS（Tyrano loadcss/loadjs）
        loadcss: function (pm) {
            return [Instruction('loadcss', {url: pm.file || pm.storage || ''})];
        },
        loadjs: function (pm) {
            return [Instruction('loadjs', {url: pm.storage || pm.file || ''})];
        },
        system: function (pm, ctx) {
            // system 常带子命令；仅处理已知的几个
            if (pm.option === 'autosave' || pm.option === 'save') return [];
            return [];
        },
        trace: function () {
            return [];
        },
        rule: function () {
            return [];
        },
        siori: function () {
            return [];
        },
        enable_save: function () {
            return [];
        },
        disable_save: function () {
            return [];
        },
        perm: function () {
            return [];
        },
        human: function () {
            return [];
        },
        time: function () {
            return [];
        },
        clearpos: function () {
            return [];
        },
        // 释放图片层（freeimage layer="1"）：Valita 中 image 映射到自定义 UI 层，
        // 这里清空自定义 UI 层作为近似清理。
        // freeimage: clear the custom UI layer (approx. since image maps to custom UI).
        freeimage: function (pm) {
            return [Instruction('freeimage', {layer: pm.layer || '0', page: pm.page || 'fore'})];
        },
        // Tyrano free / freeimage：free name="xxx" 释放指定元素，free layer="x" 释放图层。
        // Tyrano free: name="xxx" removes a named element; layer="x" frees a layer.
        free: function (pm, ctx) {
            if (pm.name) return [Instruction('freeelement', {name: pm.name})];
            return TAG_MAP.freeimage(pm, ctx);
        },
        // Tyrano 系统视图（sysview）：自定义存档/读档/backlog/menu 的 HTML 模板。
        // 引擎使用默认 UI，这里忽略以保持默认行为。
        // Tyrano sysview: custom HTML templates for save/load/backlog/menu.
        // The engine uses its own default UI; ignore to keep the default.
        sysview: function () { return []; },
        // Tyrano 默认字体设置（deffont）：引擎使用 CSS 控制字体，忽略。
        // Tyrano deffont: default font settings; the engine uses CSS, ignore.
        deffont: function () { return []; },
        // Tyrano 字体设置（font）：引擎使用 CSS，忽略。
        font: function () { return []; },
        // Tyrano 配置页面 / 消息测试等高级标签：Valita 暂不支持，忽略不中断流程。
        // Tyrano config-page / message-test advanced tags: unsupported, ignore to keep flow.
        free_layermode: function () {
            return [];
        },
        reset_camera: function () {
            return [Instruction('cameraMove', {option: {x: 0, y: 0, scale: 1, rot: 0}})];
        },
        clearstack: function () {
            return [];
        },
        seopt: function () {
            return [];
        },
        configdelay: function () {
            return [];
        },
        config_record_label: function () {
            return [];
        },
        autoconfig: function () {
            return [];
        },
        test_message_start: function () {
            return [];
        },
        test_message_reset: function () {
            return [];
        },
        // Tyrano 内置菜单按钮：映射到引擎原生菜单/存档/读档面板。
        // Tyrano built-in menu buttons: map to the engine's native panels.
        showload: function () {
            return [Instruction('showload', {})];
        },
        showsave: function () {
            return [Instruction('showsave', {})];
        },
        showmenu: function () {
            return [Instruction('showmenu', {})];
        },
        showhistory: function () {
            return [Instruction('showhistory', {})];
        },
        backtitle: function () {
            return [Instruction('backtitle', {})];
        },

        // ---- 输入 / CG (Input / CG) ----
        edit: function (pm, ctx) {
            const options = {};
            if (pm.text) options.text = pm.text;
            if (pm.ok_text) options.ok_text = pm.ok_text;
            if (pm.target) options.target = pm.target;
            return [Instruction('input', {options: options})];
        },
        qte_tap: function (pm, ctx) {
            const options = {};
            if (pm.time !== undefined) options.time = num(pm.time, 0);
            if (pm.text) options.text = pm.text;
            if (pm.tap_target) options.tap_target = pm.tap_target;
            if (pm.timeout_target) options.timeout_target = pm.timeout_target;
            return [Instruction('qte', {options: options})];
        },
        tb_cg: function (pm, ctx) {
            return [Instruction('unlockCG', {id: pm.id || pm.storage})];
        },
        opencg: function () {
            return [Instruction('openCG', {})];
        },

        // ---- 菜单按钮 / 键盘 (Menu buttons / keyboard) ----
        hidemenubutton: function () {
            return [Instruction('hidemenubutton', {})];
        },
        showmenubutton: function () {
            return [Instruction('showmenubutton', {})];
        },
        stop_keyconfig: function () {
            return [Instruction('stopkeyconfig', {})];
        },
        start_keyconfig: function () {
            return [Instruction('startkeyconfig', {})];
        },

        // ---- 清理 (Cleanup) ----
        clearfix: function () {
            return [Instruction('clearfix', {})];
        },
        clearlua: function () {
            return [];
        },

        // ---- 变量 (Variables) ----
        set_valiable: function (pm, ctx) {
            // Tyrano 变量赋值 var=... val=...
            return [Instruction('setValue', {key: pm.var || pm.name, value: pm.val})];
        },
        set_variable: function (pm, ctx) {
            return TAG_MAP.set_valiable(pm, ctx);
        },
        set_f: function (pm, ctx) {
            return [Instruction('setValue', {key: 'f.' + (pm.name || pm.var), value: pm.val})];
        }
    };

    // -------------------------------------------------------------------------
    // 文本行 -> 指令（处理行内 [p]/[r]/[cm]/[wait] 等）
    // Convert a text node into instructions (handles inline [p]/[r]/[cm]/[wait]).
    // -------------------------------------------------------------------------
    function textToInstr(node, ctx) {
        const out = [];
        const name = node.name || ctx.currentName || '';
        // # 行已设定 face，但文本行本身可能携带 face（少见），这里统一在 chara_mod 中处理
        let buffer = '';
        let faceHandled = false;

        // 若当前有 face 且与上一次不同，先切换表情
        if (node.face && name && ctx.lastFace[name] !== node.face) {
            out.push(Instruction('charFace', {name: name, face: node.face, position: 'center'}));
            ctx.lastFace[name] = node.face;
            faceHandled = true;
        }

        function flush(forcePage) {
            if (buffer) {
                out.push(Instruction('say', {name: name, text: buffer, voice: ''}));
                buffer = '';
            }
            // forcePage 对应 [p]：强制翻页（Valita 中 say 本身即等待点击）
            // forcePage for [p]: a page break (Valita's say already waits for a click)
        }

        for (const seg of node.segments) {
            if (seg.kind === 'text') {
                buffer += seg.value;
            } else {
                // inline tag
                const tag = seg.tag;
                const pm = seg.pm || {};
                if (tag === 'p') {
                    flush(true);
                } else if (tag === 'r') {
                    buffer += '\n';
                } else if (tag === 'cm' || tag === 'ct') {
                    flush(false);
                    out.push(Instruction('clearText', {}));
                } else if (tag === 'wait') {
                    flush(false);
                    out.push(Instruction('wait', {duration: num(pm.time, 0)}));
                } else if (tag === 'chara_face' || tag === 'chara_mod') {
                    if (pm.name && pm.face) {
                        out.push(Instruction('charFace', {name: pm.name, face: pm.face, position: 'center'}));
                        ctx.lastFace[pm.name] = pm.face;
                    }
                } else if (tag === 'font') {
                    // [font] 仅作样式提示，文本已包含在相邻 text 段，忽略标签本身
                    // [font] is a style hint; the text lives in adjacent segments, ignore the tag
                } else if (tag === 'ruby' || tag === 'lsp' || tag === 'img' || tag === 's' || tag === 'er') {
                    // 行内复杂标签：ruby/lsp/img/s 等直接丢弃（文本优先）
                    // Inline complex tags (ruby/lsp/img/s) are dropped (text-first)
                } else {
                    // 其他行内标签尝试按普通标签处理 / try other inline tags as normal tags
                    const handler = TAG_MAP[tag];
                    if (handler) {
                        const r = handler(pm, ctx);
                        if (Array.isArray(r)) r.forEach(function (x) {
                            out.push(x);
                        });
                        else if (r) out.push(r);
                    }
                }
            }
        }
        flush(false);
        return out;
    }

    // -------------------------------------------------------------------------
    // 语法树 -> 指令数组 (tree -> instruction array)
    // -------------------------------------------------------------------------
    function toInstructions(ksText) {
        const tree = parse(ksText);
        const ctx = makeCtx();
        const out = [];

        // 宏表：name -> body（节点数组）
        // Macro table: name -> body (node array).
        // 先合并跨文件注册的全局宏（system/builder.ks 等），再合并本文件宏。
        // Merge cross-file registered global macros first, then this file's macros.
        const macros = {};
        for (const name in GLOBAL_MACROS) macros[name] = GLOBAL_MACROS[name];
        for (const node of tree) {
            if (node.type === 'macro') macros[node.name] = node.body;
        }

        // 参数替换：%param -> 实际值；&mp.xxx -> 实际值
        // Substitute params: %param -> value; &mp.xxx -> value.
        function substituteValue(v, pm) {
            if (typeof v !== 'string') return v;
            let s = v;
            s = s.replace(/%([A-Za-z0-9_]+)/g, function (_, key) {
                return (pm[key] !== undefined) ? String(pm[key]) : '%' + key;
            });
            s = s.replace(/&mp\.([A-Za-z0-9_]+)/g, function (_, key) {
                return (pm[key] !== undefined) ? String(pm[key]) : '&mp.' + key;
            });
            return s;
        }

        // 替换脚本代码 / 表达式里的裸 mp.xxx 为 JS 字面量（用于 [iscript] 与 [if exp]）。
        // Tyrano 在 [iscript]/[if exp] 里直接访问 mp.xxx（无需 & 前缀），故需按字面量替换。
        // Substitutes bare mp.xxx in script code / expressions into JS literals.
        function substituteCode(code, pm) {
            if (typeof code !== 'string') return code;
            let s = substituteValue(code, pm);
            s = s.replace(/mp\.([A-Za-z0-9_]+)/g, function (_, key) {
                const v = pm[key];
                if (v === undefined || v === null) return 'undefined';
                if (typeof v === 'number') return String(v);
                if (typeof v === 'boolean') return String(v);
                return jsStr(String(v));
            });
            return s;
        }

        // 解析 [iscript] 里的 mp.xxx = 表达式 赋值，静态求值并更新 pm，
        // 同时从 code 中移除这些赋值语句（其"效果"已通过更新 pm 实现）。
        // 用于模拟 Tyrano 宏内动态修改宏参数（如 mp.target = "*"+mp.id）。
        // Parses mp.xxx = expr assignments in [iscript], evaluates them statically,
        // updates pm, and removes them from the code (their effect is now in pm).
        function parseMpAssignments(code, pm) {
            if (typeof code !== 'string') return code;
            return code.replace(/mp\.([A-Za-z0-9_]+)\s*=\s*([^;\n]+);/g, function (_, key, exprStr) {
                let expr = exprStr.trim();
                expr = expr.replace(/mp\.([A-Za-z0-9_]+)/g, function (_, k) {
                    const v = pm[k];
                    if (v === undefined || v === null) return 'undefined';
                    if (typeof v === 'number') return String(v);
                    return jsStr(String(v));
                });
                try {
                    const val = new Function('return (' + expr + ');')();
                    pm[key] = val;
                } catch (e) {
                    // 无法静态求值（如数组/对象操作），保留原样交由运行时
                }
                return '';
            });
        }

        // 深拷贝一个宏体节点并替换其中的参数引用
        // Deep-copy a macro body node and substitute param references.
        function substituteNode(node, pm) {
            // script 节点：先提取 mp 赋值（更新 pm），再替换剩余代码。
            if (node.type === 'script') {
                const cleaned = parseMpAssignments(node.code, pm);
                return {type: 'script', code: substituteCode(cleaned, pm)};
            }
            const copy = {};
            for (const k of Object.keys(node)) {
                if (k === 'type') {
                    copy.type = node.type;
                    continue;
                }
                if (k === 'code') {
                    copy.code = substituteCode(node.code, pm);
                    continue;
                }
                if (k === 'pm') {
                    const newPm = {};
                    for (const pk of Object.keys(node.pm || {})) {
                        // if/elsif 的 exp 是表达式，需按代码语义替换裸 mp.xxx
                        if (pk === 'exp' && (node.tag === 'if' || node.tag === 'elsif' || node.tag === 'elseif')) {
                            newPm[pk] = substituteCode(node.pm[pk], pm);
                        } else {
                            newPm[pk] = substituteValue(node.pm[pk], pm);
                        }
                    }
                    copy.pm = newPm;
                    continue;
                }
                if (k === 'segments') {
                    copy.segments = (node.segments || []).map(function (seg) {
                        if (seg.kind === 'text') return {kind: 'text', value: substituteValue(seg.value, pm)};
                        const sc = {};
                        for (const sk of Object.keys(seg)) sc[sk] = seg[sk];
                        if (sc.pm) {
                            const np = {};
                            for (const pk of Object.keys(sc.pm || {})) np[pk] = substituteValue(sc.pm[pk], pm);
                            sc.pm = np;
                        }
                        return sc;
                    });
                    continue;
                }
                copy[k] = (typeof node[k] === 'string') ? substituteValue(node[k], pm) : node[k];
            }
            return copy;
        }

        // 处理节点序列（支持递归宏展开）
        // Process a node sequence (with recursive macro expansion).
        function processNodes(nodes) {
            for (const node of nodes) processNode(node);
        }

        function processNode(node) {
            switch (node.type) {
                case 'comment':
                    break;
                case 'macro':
                    break;   // 宏定义不产出指令 / macro definition emits nothing
                case 'script':
                    // 内联脚本（[iscript]...[endscript]）-> eval 指令
                    // Inline script ([iscript]...[endscript]) -> eval instruction.
                    out.push(Instruction('eval', {code: node.code}));
                    break;
                case 'label':
                    out.push(Instruction('label', {name: cleanLabel(node.name)}));
                    break;
                case 'speaker':
                    ctx.currentName = node.name || ctx.currentName;
                    if (node.face) {
                        ctx.currentFace = node.face;
                        if (node.name) {
                            out.push(Instruction('charFace', {name: node.name, face: node.face, position: 'center'}));
                            ctx.lastFace[node.name] = node.face;
                        }
                    }
                    break;
                case 'text':
                    textToInstr(node, ctx).forEach(function (x) {
                        out.push(x);
                    });
                    break;
                case 'tag': {
                    // 宏调用优先于内置标签 / macro call takes precedence over built-in tags
                    if (macros[node.tag]) {
                        const expanded = (macros[node.tag] || []).map(function (mn) {
                            return substituteNode(mn, node.pm || {});
                        });
                        processNodes(expanded);
                        break;
                    }
                    const handler = TAG_MAP[node.tag];
                    if (handler) {
                        const r = handler(wrapDynamicPm(node.pm || {}), ctx);
                        if (Array.isArray(r)) r.forEach(function (x) {
                            out.push(x);
                        });
                        else if (r) out.push(r);
                    } else {
                        ctx.warnings.push('未映射的标签 (unmapped tag): @' + node.tag);
                    }
                    break;
                }
                default:
                    break;
            }
        }

        processNodes(tree);
        return {instructions: out, warnings: ctx.warnings};
    }

    // -------------------------------------------------------------------------
    // 指令 -> 可运行 JS 代码（scriptGen 链式 API）
    // Convert instructions into runnable JS code (scriptGen chainable API)
    // -------------------------------------------------------------------------
    function instrToCode(ins) {
        switch (ins.type) {
            case 'label':
                return 'VE.label(' + jsStr(ins.name) + ');';
            case 'jump':
                return 'VE.jump(' + jsStr(ins.label) + ');';
            case 'call':
                return 'VE.call(' + jsStr(ins.file) + ', ' + jsStr(ins.label) + ');';
            case 'return':
                return 'VE.returnCall();';
            case 'say':
                return 'VE.say(' + jsStr(ins.name) + ', ' + jsStr(ins.text) + (ins.voice ? ', ' + jsStr(ins.voice) : '') + ');';
            case 'ptext':
                return 'VE.ptext(' + jsStr(ins.text) + ', ' + jsObj(ins.option || {}) + ');';
            case 'mtext':
                return 'VE.mtext(' + jsStr(ins.text) + ', ' + jsObj(ins.option || {}) + ');';
            case 'clearText':
                return 'VE.clearText();';
            case 'wait':
                return 'VE.wait(' + (ins.duration || 0) + ');';
            case 'waitClick':
                return 'VE.waitClick();';
            case 'bg':
                return 'VE.bg(' + jsStr(ins.url) + ', ' + jsObj(ins.option || {}) + ');';
            case 'bgNext':
                return 'VE.bgNext(' + jsStr(ins.url) + ');';
            case 'bgSwitch':
                return 'VE.bgSwitch();';
            case 'showCharacter':
                return 'VE.showChar(' + jsStr(ins.name) + ', ' + jsObj(ins.option || {}) + ');';
            case 'hideCharacter':
                return 'VE.hideChar(' + jsStr(ins.name) + (ins.option && Object.keys(ins.option).length ? ', ' + jsObj(ins.option) : '') + ');';
            case 'hideAllCharacters':
                return 'VE.hideAllCharacters(' + (ins.time || 0) + ', ' + (ins.wait || false) + ');';
            case 'charFace':
                return 'VE.setCharFace(' + jsStr(ins.name) + ', ' + jsStr(ins.face) + (ins.position ? ', ' + jsStr(ins.position) : '') + ');';
            case 'moveChar':
                return 'VE.moveChar(' + jsStr(ins.name) + ', ' + jsObj(ins.option || {}) + ');';
            case 'setCustomUI':
                return 'VE.setCustomUI(' + jsStr(ins.html) + (ins.option ? ', ' + jsObj(ins.option) : '') + ');';
            case 'bgm':
                return 'VE.bgm(' + jsStr(ins.url) + ', ' + jsObj(ins.option || {}) + ');';
            case 'stopBgm':
                return 'VE.stopbgm(' + jsObj(ins.option || {}) + ');';
            case 'snd':
                return 'VE.playse(' + jsStr(ins.url) + ', ' + jsObj(ins.option || {}) + ');';
            case 'stopSeCmd':
                return 'VE.stopse(' + (ins.buf === undefined ? 'undefined' : ins.buf) + ', ' + jsObj(ins.option || {}) + ');';
            case 'voice':
                return 'VE.playvoice(' + jsStr(ins.url) + ');';
            case 'stopVoice':
                return 'VE.stopvoice();';
            case 'effect':
                return 'VE.effect(' + jsStr(ins.effect) + ', ' + jsObj(ins.options || {}) + ');';
            case 'stopEffect':
                return 'VE.stopEffect();';
            case 'title':
                return 'VE.title(' + jsObj(ins.option || {}) + ');';
            case 'choice':
                return 'VE.choice(' + jsObj(ins.options) + ');';
            case 'if': {
                const t = ins.then && ins.then.jump ? '{ jump: ' + jsStr(ins.then.jump) + ' }' : '{ exec: true }';
                const e = ins.else && ins.else.jump ? '{ jump: ' + jsStr(ins.else.jump) + ' }' : '{}';
                return 'VE.ifcond(' + jsStr(ins.cond) + ', ' + t + ', ' + e + ');';
            }
            case 'eval':
                return 'VE.evalscript(' + jsStr(ins.code) + ');';
            case 'setValue':
                return 'VE.setValue(' + jsStr(ins.key) + ', ' + jsStr(ins.value) + ');';
            case 'setSwitch':
                return 'VE.setSwitch(' + jsStr(ins.key) + ', ' + (typeof ins.value === 'boolean' ? ins.value : jsStr(ins.value)) + ');';
            case 'mask':
                return 'VE.mask(' + jsStr(ins.color) + ', ' + jsObj(ins.option || {}) + ');';
            case 'maskOff':
                return 'VE.maskOff(' + jsObj(ins.option || {}) + ');';
            case 'quake':
                return 'VE.quake(' + jsObj(ins.option || {}) + ');';
            case 'shakeChar':
                return 'VE.shakeChar(' + jsStr(ins.name) + ', ' + jsObj(ins.option || {}) + ');';
            case 'bgmovie':
                return 'VE.bgmovie(' + jsStr(ins.url) + ', ' + jsObj(ins.option || {}) + ');';
            case 'bgmovieOff':
                return 'VE.bgmovieOff();';
            case 'video':
                return 'VE.video(' + jsObj(ins.option || {}) + ');';
            case 'stopVideo':
                return 'VE.stopVideo();';
            case 'button':
                return 'VE.button(' + jsObj(ins.options || {}) + ');';
            case 'glink':
                return 'VE.glink(' + jsObj(ins.options || {}) + ');';
            case 'qte':
                return 'VE.qte(' + jsObj(ins.options || {}) + ');';
            case 'input':
                return 'VE.input(' + jsObj(ins.options || {}) + ');';
            case 'unlockCG':
                return 'VE.unlockCG(' + jsStr(ins.id) + ');';
            case 'openCG':
                return 'VE.openCG();';
            case 'moveBg':
                return 'VE.moveBg(' + jsObj(ins.option || {}) + ');';
            case 'lensMoveBg':
                return 'VE.lensMoveBg(' + jsObj(ins.option || {}) + ');';
            case 'cameraMove':
                return 'VE.cameraMove(' + jsObj(ins.option || {}) + ');';
            case 'lens':
                return 'VE.lens(' + jsObj(ins.option || {}) + ');';
            case 'anim':
                return 'VE.animate(' + jsStr(ins.name) + ', ' + jsStr(ins.anim) + ', ' + jsObj(ins.options || {}) + ');';
            case 'hidemenubutton':
                return 'VE.hidemenubutton();';
            case 'showmenubutton':
                return 'VE.showmenubutton();';
            case 'stopkeyconfig':
                return 'VE.stopkeyconfig();';
            case 'startkeyconfig':
                return 'VE.startkeyconfig();';
            case 'clearfix':
                return 'VE.clearfix();';
            case 'setCharacter':
                return 'VE.regCharacter(' + jsStr(ins.name) + ', ' + jsObj(ins.options || {}) + ');';
            default:
                return '// [未生成代码] unknown instruction: ' + ins.type;
        }
    }

    function toScript(ksText, opts) {
        opts = opts || {};
        const res = toInstructions(ksText);
        const lines = ['// 由 ksConverter 生成的 Valita 脚本 (Generated by ksConverter)'];
        lines.push('// source: TyranoScript .ks');
        lines.push('(function(){');
        lines.push('  if (typeof VE === "undefined") { console.error("VE (scriptGen) 未加载 / scriptGen not loaded"); return; }');
        for (const ins of res.instructions) {
            lines.push('  ' + instrToCode(ins));
        }
        lines.push('  VE.runAll();');
        lines.push('})();');
        const warnings = res.warnings.length
            ? '\n/* 警告 (warnings):\n' + res.warnings.map(function (w) {
            return ' * ' + w;
        }).join('\n') + '\n */'
            : '';
        return {code: lines.join('\n'), warnings: res.warnings};
    }

    // -------------------------------------------------------------------------
    // 统一入口 (Unified entry)
    // -------------------------------------------------------------------------
    function convert(ksText, opts) {
        opts = opts || {};
        if (opts.mode === 'script') {
            const r = toScript(ksText, opts);
            return {mode: 'script', code: r.code, warnings: r.warnings};
        }
        const r = toInstructions(ksText);
        return {mode: 'instructions', instructions: r.instructions, warnings: r.warnings};
    }

    return {
        parse: parse,
        toInstructions: toInstructions,
        toScript: toScript,
        convert: convert,
        registerMacros: registerMacros,
        // 便于调试的导出 / exports for debugging
        _TAG_MAP: TAG_MAP
    };
});
