/**
 * vscBinary.ts — VSB（Valita Script Binary）自定义二进制格式编解码
 *
 * 设计目标：
 *  - 指令类型用 1 字节 opcode（内置类型查表；未知/插件类型用 0xFF + 字符串表索引，保证可扩展）
 *  - 所有字符串（字段名 + 字符串值 + 扩展类型名）集中进「字符串表」去重一次，零重复字节
 *  - 字段值用自描述 tag 编码（null/bool/int/float/str/arr/map），嵌套对象/数组自然递归
 *  - 纯 TS、零依赖、可在 Node（构建期）与浏览器（运行期）双向使用
 *
 * 字节布局：
 *   Header(8B): 'V' 'S' 'B' '1' | version | flags | reserved
 *   StringTable: u32 count + (u16 len + UTF-8) * count
 *   Meta:       MAP（脚本元信息）
 *   Body:       u32 count + InstructionRecord * count
 *   InstructionRecord: u8 opcode [u32 typeNameIdx?] MAP(fields)
 */

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

const VSB_MAGIC = [0x56, 0x53, 0x42, 0x31]; // "VSB1"
const VSB_VERSION = 1;

// 值 tag
const TAG_NULL = 0x00;
const TAG_FALSE = 0x01;
const TAG_TRUE = 0x02;
const TAG_UINT = 0x03; // LEB128 无符号变长
const TAG_INT = 0x04; // LEB128 有符号变长
const TAG_FLOAT = 0x05; // 8B IEEE754 LE
const TAG_STR = 0x06; // u32 字符串表索引
const TAG_ARR = 0x07; // u32 len + 元素
const TAG_MAP = 0x08; // u32 len + (u32 keyIdx, value)
const TAG_STR_RAW = 0x09; // u16 len + UTF-8（兜底）

const OPCODE_EXTENDED = 0xff; // 扩展类型：opcode 后跟 u32 类型名索引

// ---------------------------------------------------------------------------
// Opcode 表（基于 src/engine/script.ts 真实指令集；新增指令只需在此追加）
// ---------------------------------------------------------------------------

const TYPE_TO_OPCODE: Record<string, number> = {
  say: 0x01,
  waitClick: 0x02,
  mtext: 0x03,
  ptext: 0x04,
  clearText: 0x05,
  bg: 0x06,
  bgNext: 0x07,
  bgSwitch: 0x08,
  setCharacter: 0x09,
  setCostume: 0x0a,
  choice: 0x0b,
  charFace: 0x0c,
  showCharacter: 0x0d,
  hideCharacter: 0x0e,
  anim: 0x0f,
  bgm: 0x10,
  stopBgm: 0x11,
  voice: 0x12,
  stopVoice: 0x13,
  snd: 0x14,
  stopSnd: 0x15,
  stopSeCmd: 0x16,
  call: 0x17,
  return: 0x18,
  sleepgame: 0x19,
  awakegame: 0x1a,
  preload: 0x1b,
  showload: 0x1c,
  showsave: 0x1d,
  showmenu: 0x1e,
  showhistory: 0x1f,
  backtitle: 0x20,
  effect: 0x21,
  stopEffect: 0x22,
  wait: 0x23,
  title: 0x24,
  label: 0x25,
  jump: 0x26,
  setValue: 0x27,
  setSwitch: 0x28,
  pushValue: 0x29,
  moveChar: 0x2a,
  setCharScale: 0x2b,
  setGlobalCharScale: 0x2c,
  resetChar: 0x2d,
  moveBg: 0x2e,
  bgMovable: 0x2f,
  lensMoveBg: 0x30,
  cameraMove: 0x31,
  lens: 0x32,
  video: 0x33,
  stopVideo: 0x34,
  setCustomUI: 0x35,
  image: 0x36,
  freeimage: 0x37,
  freeelement: 0x38,
  openScreen: 0x39,
  closeScreen: 0x3a,
  regCharacter: 0x3b,
  registerPage: 0x3c,
  if: 0x3d,
  eval: 0x3e,
  mask: 0x3f,
  maskOff: 0x40,
  quake: 0x41,
  shakeChar: 0x42,
  bgmovie: 0x43,
  bgmovieOff: 0x44,
  button: 0x45,
  glink: 0x46,
  qte: 0x47,
  input: 0x48,
  unlockCG: 0x49,
  openCG: 0x4a,
  plugin: 0x4b,
  loadcss: 0x4c,
  loadjs: 0x4d,
  hidemenubutton: 0x4e,
  showmenubutton: 0x4f,
  stopkeyconfig: 0x50,
  startkeyconfig: 0x51,
  clearfix: 0x52,
  hideAllCharacters: 0x53,
};

const OPCODE_TO_TYPE: string[] = [];
for (const t in TYPE_TO_OPCODE) OPCODE_TO_TYPE[TYPE_TO_OPCODE[t]] = t;

// ---------------------------------------------------------------------------
// 低层读写工具
// ---------------------------------------------------------------------------

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function writeU16(bytes: number[], v: number): void {
  bytes.push((v >>> 0) & 0xff, (v >>> 8) & 0xff);
}
function writeU32(bytes: number[], v: number): void {
  bytes.push(
    (v >>> 0) & 0xff,
    (v >>> 8) & 0xff,
    (v >>> 16) & 0xff,
    (v >>> 24) & 0xff
  );
}
function writeVarUint(bytes: number[], value: number): void {
  let v = value >>> 0;
  do {
    let b = v & 0x7f;
    v >>>= 7;
    if (v) b |= 0x80;
    bytes.push(b);
  } while (v);
}
function writeVarInt(bytes: number[], value: number): void {
  let v = value | 0;
  let more = true;
  while (more) {
    let b = v & 0x7f;
    v >>= 7;
    if ((v === 0 && (b & 0x40) === 0) || (v === -1 && (b & 0x40) !== 0)) {
      more = false;
    } else {
      b |= 0x80;
    }
    bytes.push(b);
  }
}

interface Cursor {
  view: DataView;
  p: number;
}

function readU16(s: Cursor): number {
  const v = s.view.getUint16(s.p, true);
  s.p += 2;
  return v;
}
function readU32(s: Cursor): number {
  const v = s.view.getUint32(s.p, true);
  s.p += 4;
  return v;
}
function readVarUint(s: Cursor): number {
  let result = 0;
  let shift = 0;
  let b: number;
  do {
    b = s.view.getUint8(s.p++);
    result |= (b & 0x7f) << shift;
    shift += 7;
  } while (b & 0x80);
  return result >>> 0;
}
function readVarInt(s: Cursor): number {
  let result = 0;
  let shift = 0;
  let b: number;
  do {
    b = s.view.getUint8(s.p++);
    result |= (b & 0x7f) << shift;
    shift += 7;
  } while (b & 0x80);
  if (shift < 32 && (result & (1 << (shift - 1))) !== 0) {
    result |= ~0 << shift;
  }
  return result;
}

// ---------------------------------------------------------------------------
// 字符串表
// ---------------------------------------------------------------------------

class StringTable {
  list: string[] = [];
  index = new Map<string, number>();
  intern(s: string): number {
    let i = this.index.get(s);
    if (i === undefined) {
      i = this.list.length;
      this.list.push(s);
      this.index.set(s, i);
    }
    return i;
  }
}

// ---------------------------------------------------------------------------
// 编码
// ---------------------------------------------------------------------------

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

function collectStrings(node: any, st: StringTable): void {
  if (node == null || typeof node === 'boolean' || typeof node === 'number') return;
  if (typeof node === 'string') {
    st.intern(node);
    return;
  }
  if (Array.isArray(node)) {
    for (const e of node) collectStrings(e, st);
    return;
  }
  if (typeof node === 'object') {
    for (const k in node) {
      st.intern(k);
      collectStrings(node[k], st);
    }
  }
}

function writeValue(bytes: number[], v: any, st: StringTable): void {
  if (v === null || v === undefined) {
    bytes.push(TAG_NULL);
    return;
  }
  if (typeof v === 'boolean') {
    bytes.push(v ? TAG_TRUE : TAG_FALSE);
    return;
  }
  if (typeof v === 'number') {
    if (Number.isInteger(v) && Math.abs(v) < 0x20000000000000) {
      if (v >= 0) {
        bytes.push(TAG_UINT);
        writeVarUint(bytes, v);
      } else {
        bytes.push(TAG_INT);
        writeVarInt(bytes, v);
      }
    } else {
      bytes.push(TAG_FLOAT);
      const tmp = new DataView(new ArrayBuffer(8));
      tmp.setFloat64(0, v, true);
      for (let k = 0; k < 8; k++) bytes.push(tmp.getUint8(k));
    }
    return;
  }
  if (typeof v === 'string') {
    bytes.push(TAG_STR);
    writeU32(bytes, st.intern(v));
    return;
  }
  if (Array.isArray(v)) {
    bytes.push(TAG_ARR);
    writeU32(bytes, v.length);
    for (const e of v) writeValue(bytes, e, st);
    return;
  }
  if (typeof v === 'object') {
    bytes.push(TAG_MAP);
    const ent = Object.entries(v);
    writeU32(bytes, ent.length);
    for (const [k, val] of ent) {
      writeU32(bytes, st.intern(k));
      writeValue(bytes, val, st);
    }
    return;
  }
  bytes.push(TAG_NULL);
}

function writeInstruction(bytes: number[], ins: any, st: StringTable): void {
  const t = ins.type;
  let opcode = TYPE_TO_OPCODE[t];
  if (opcode === undefined) opcode = OPCODE_EXTENDED;
  bytes.push(opcode);
  if (opcode === OPCODE_EXTENDED) {
    writeU32(bytes, st.intern(t));
  }
  const fields = Object.entries(ins).filter(([k]) => k !== 'type');
  writeU32(bytes, fields.length);
  for (const [k, val] of fields) {
    writeU32(bytes, st.intern(k));
    writeValue(bytes, val, st);
  }
}

/**
 * 将解析后的 { meta, instructions } 编码为 VSB 二进制 Uint8Array。
 */
export function encodeVsb(meta: Record<string, any>, instructions: any[]): Uint8Array {
  const st = new StringTable();
  // 预收集所有字符串（保证字符串表在指令体之前写出）
  collectStrings(meta, st);
  for (const ins of instructions) {
    const t = (ins as any).type;
    if (!(t in TYPE_TO_OPCODE)) st.intern(t);
    for (const k in ins) {
      if (k === 'type') continue;
      st.intern(k);
      collectStrings((ins as any)[k], st);
    }
  }

  const bytes: number[] = [];
  for (const b of VSB_MAGIC) bytes.push(b);
  bytes.push(VSB_VERSION, 0, 0); // version, flags, reserved
  // 字符串表
  writeU32(bytes, st.list.length);
  for (const s of st.list) {
    const u = textEncoder.encode(s);
    writeU16(bytes, u.length);
    for (const bb of u) bytes.push(bb);
  }
  // meta
  writeValue(bytes, meta || {}, st);
  // 指令体
  writeU32(bytes, instructions.length);
  for (const ins of instructions) writeInstruction(bytes, ins, st);

  return new Uint8Array(bytes);
}

// ---------------------------------------------------------------------------
// 解码
// ---------------------------------------------------------------------------

function readValue(s: Cursor, st: string[]): any {
  const tag = s.view.getUint8(s.p++);
  switch (tag) {
    case TAG_NULL:
      return null;
    case TAG_FALSE:
      return false;
    case TAG_TRUE:
      return true;
    case TAG_UINT:
      return readVarUint(s);
    case TAG_INT:
      return readVarInt(s);
    case TAG_FLOAT: {
      const v = s.view.getFloat64(s.p, true);
      s.p += 8;
      return v;
    }
    case TAG_STR:
      return st[readU32(s)];
    case TAG_ARR: {
      const len = readU32(s);
      const arr: any[] = [];
      for (let k = 0; k < len; k++) arr.push(readValue(s, st));
      return arr;
    }
    case TAG_MAP: {
      const n = readU32(s);
      const obj: any = {};
      for (let k = 0; k < n; k++) {
        const ki = readU32(s);
        obj[st[ki]] = readValue(s, st);
      }
      return obj;
    }
    case TAG_STR_RAW: {
      const len = readU16(s);
      const arr: number[] = [];
      for (let k = 0; k < len; k++) arr.push(s.view.getUint8(s.p++));
      return textDecoder.decode(new Uint8Array(arr));
    }
    default:
      throw new Error('[VSB] unknown value tag: 0x' + tag.toString(16));
  }
}

function readInstruction(s: Cursor, st: string[]): any {
  const opcode = s.view.getUint8(s.p++);
  let type: string;
  if (opcode === OPCODE_EXTENDED) {
    type = st[readU32(s)];
  } else {
    type = OPCODE_TO_TYPE[opcode];
    if (!type) throw new Error('[VSB] unknown opcode: 0x' + opcode.toString(16));
  }
  const fieldCount = readU32(s);
  const ins: any = { type };
  for (let k = 0; k < fieldCount; k++) {
    const key = st[readU32(s)];
    ins[key] = readValue(s, st);
  }
  return ins;
}

/**
 * 解码 VSB 二进制，返回 { meta, instructions }。
 */
export function decodeVsb(data: Uint8Array): { meta: Record<string, any>; instructions: any[] } {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const s: Cursor = { view, p: 0 };
  for (let i = 0; i < 4; i++) {
    if (view.getUint8(i) !== VSB_MAGIC[i]) {
      throw new Error('[VSB] invalid magic header');
    }
  }
  s.p = 4;
  const version = view.getUint8(s.p++);
  s.p += 2; // flags + reserved
  if (version > VSB_VERSION) {
    throw new Error('[VSB] unsupported version: ' + version);
  }
  const strCount = readU32(s);
  const st: string[] = [];
  for (let k = 0; k < strCount; k++) {
    const len = readU16(s);
    const arr: number[] = [];
    for (let j = 0; j < len; j++) arr.push(view.getUint8(s.p++));
    st.push(textDecoder.decode(new Uint8Array(arr)));
  }
  const meta = readValue(s, st) as Record<string, any>;
  const insCount = readU32(s);
  const instructions: any[] = [];
  for (let k = 0; k < insCount; k++) instructions.push(readInstruction(s, st));
  return { meta: meta || {}, instructions };
}

export { TYPE_TO_OPCODE, OPCODE_TO_TYPE };
