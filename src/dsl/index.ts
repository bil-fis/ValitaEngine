/**
 * DSL 出口 barrel
 */
export { parseVsc } from './vscParser.ts';
export { compileVsc, compileVscToBase64 } from './vscCompiler.ts';
export { encodeVsb, decodeVsb, TYPE_TO_OPCODE, OPCODE_TO_TYPE } from './vscBinary.ts';
export { LoadVsc, LoadVscText, LoadVscBinary } from './vscLoader.ts';
