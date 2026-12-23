# 海隼 · 岬湾飞行俱乐部

在群岛贴海飞行，沿红岩峡谷绕过岩柱，再切到近地轨道，试着让机头和运动方向分开。单人自由飞行适合先熟悉四种机型，朋友房支持限时击落和回合淘汰。

## 构建与试玩

准备 Node.js 22 或更新版本，在仓库根目录运行以下命令。

~~~sh
npm ci
node build.mjs
~~~

双击生成的 **dist/海隼.html** 即可单人离线试玩。W 和 S 调整油门，V 切换座舱，M 打开航图。近地轨道可以用 Q 和 E 侧推，用 X 制动。

在可信的局域网开房时，在仓库根目录运行 `node dist/room.cjs`，再访问 <http://localhost:8137/>。

[完整按键和房间说明](试玩说明.txt) · [姿态计算](public/attitude.mjs) · [轨道运动](public/orbit-motion.mjs) · [房间服务](server.mjs)

飞行模型面向游戏操作。构建脚本会把 Three.js 和 ws 的许可放入 dist/LICENSES.txt。
