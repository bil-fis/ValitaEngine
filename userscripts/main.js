import script from './game.vsc';   // 默认导出 = Instruction[]
LoadVsc('game', script);           // 等价于 defineScript('game', script)
startGame();                       // 引擎已有全局函数