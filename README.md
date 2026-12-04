# 100BV-Helper · 市场领包助手

为 100B VTubers 编写的浏览器用户脚本，可领取免费卡包，也可在电脑与手机之间迁移游戏存档。**助手绝不替玩家开包。** 新玩家需自行开包升到 2 级，解锁市场后即可开始收集。[打开游戏](https://laplace.live/100bv)

| 市场入口 | 可领取内容 |
| --- | --- |
| 货架上各卡包的「领取」 | 每 15 分钟补货 6 个卡包，助手逐项领取本轮剩余的卡包 |
| 货架下方「基础包 ×5」的「领取」 | 每次 5 个基础包，领取后进入 5 分钟冷却 |
| 货架下方「黄金真实主播包」的「领取」 | 每升 10 级可领 1 包。累计多个档位时，助手按游戏显示的奖励等级逐包补领 |

![游戏市场实拍，六个独立货位下方是领取五个基础包的按钮](docs/screenshots/market.jpg)

## 安装

### Android Via 浏览器

1. 在 Via 中打开脚本直链，确认安装「100BV 市场领包助手」。Via 内置的脚本管理器会接管安装；已有旧版时会提示更新。[安装或更新脚本](https://raw.githubusercontent.com/mueasier/100BV-Helper/main/100bv-helper.user.js)
2. 在 Via 中打开或刷新简体中文游戏页，点右下方的「领包」展开面板。如果原先用 Android Chrome 玩，先从 Chrome 导出 JSON，再在 Via 的「存档迁移」中备份并导入。[手机导出步骤](#只用手机导出)
3. 确认进度正确、市场已解锁后，点「开始」。保留这个游戏标签页即可，可以停在主页或图鉴。

### 使用 Tampermonkey 的浏览器

**iPhone / iPad 用户请注意：以下 Safari 操作理论可行，尚未经过本项目真机验证。** 这包括安装助手、自动领包、回到前台检查、导出与导入存档，以及通过快捷指令或 Mac 网页检查器导出。

1. 在平时玩游戏的浏览器中安装 Tampermonkey。电脑使用 Chrome 或 Edge，Android 使用 Firefox，iPhone 或 iPad 使用 Safari。在 Safari 设置中启用扩展，并允许它在 `laplace.live` 上运行。Chrome 或 Edge 若提示缺少用户脚本权限，按扩展提示启用。[各平台官方下载入口](https://www.tampermonkey.net/faq.php?locale=en&q=Q406) · [Chrome 与 Edge 的脚本权限](https://www.tampermonkey.net/faq.php?locale=en&q=Q209)
2. 打开仓库中的脚本文件，在 GitHub 文件页点击 **Raw**。若 Tampermonkey 弹出安装页，点「安装」；若浏览器显示源码，在 Tampermonkey 中选择「添加新脚本」，用完整源码替换模板、保存并启用。手机上也可将同一文件传到本机，再复制到编辑器。[100bv-helper.user.js](./100bv-helper.user.js)
3. 打开或刷新游戏页，切换至简体中文。新标签页默认暂停，点右下角「领包」展开面板，确认是自己的角色和库存后，再点「开始」。

## 使用

- **挂机。** 保留一个游戏标签页即可。助手按货架和基础包的倒计时安排检查，进入市场后依次领取剩余货位、五个基础包和已解锁的黄金等级奖励，再到主页核对各包种的库存。面板显示下次检查时间和最近一次入库结果。
- **暂停。** 点「暂停」后，助手会收成右侧的「领包」小按钮。点它可以查看状态或迁移存档，点「开始」才会恢复领取。助手因市场未解锁或库存异常自动暂停时，会短暂显示原因，之后仍可展开查看。存档迁移期间会保留面板，看完结果可点「收起」。
- **手动玩。** 助手会等开包操作和游戏弹窗结束后再继续检查。同一标签页刷新后会恢复之前的启动或暂停状态。
- **市场未解锁。** 等游戏导航就绪后，助手会停止并提醒你手动开包升至 2 级。解锁后点击「开始」即可。
- **库存为空。** 市场已解锁时，即使主页显示「卡包拆完了」，助手也会自动进入市场。若旧版在这个画面一直显示「等待游戏操作结束」，更新到 1.1.1 或更高版本并刷新游戏标签页即可。
- **手机锁屏。** 系统可能暂停网页。回到游戏时会立即检查当前可领的卡包。休眠期间已轮换的货架可能错过，关闭游戏页即停止领取。
- **结果核对。** 助手核对各包种的数量变化以及「已拆」计数。两者与本轮操作一致时才报告已入库。若核对不符，助手会暂停，保留提示供你检查库存。页面只识别已确认的中文市场控件。

## 在电脑和手机间迁移存档

下图是使用合成存档截取的导入预览。「本机」是当前设备的进度，「文件」是即将导入的进度。示例中，确认导入会用文件里的 13 包库存替换本机的 6 包。

<img src="docs/screenshots/migration-preview.png" width="360" alt="助手导入预览，同时列出本机和文件的库存、图鉴和已拆包数">

1. 在源端暂停领取，点「领包」展开面板，再选「存档迁移 → 导出当前存档」，将下载的 JSON 文件传到目标设备。如果手机没有自动弹出下载，可点「另存 JSON 文件」，使用浏览器的保存或分享菜单。
2. 在目标端打开简体中文游戏页，关闭同一浏览器的其他游戏标签页，选择该文件。面板会分别显示本机和文件中的库存、图鉴张数、已拆包数。核对方向后点「备份并导入」。
3. 助手先把目标端现有存档原文写入本机 IndexedDB 并回读，成功后才覆盖游戏存档并刷新。若目标端没有存档，直接导入。若两份原文相同，保留上次备份。文件错误、备份失败或预览后目标进度变化都会中止导入。
4. 刷新后助手比对每种卡包的数量、图鉴内的卡片数据和已拆包数，再读取游戏主页库存及图鉴总数。面板显示「迁移核对通过」后，可手动开始领取。存档里若有正在翻看的卡包，助手只核对存储数据并注明页面核对已跳过。

目标端保留最近一次覆盖前的存档。「下载上次目标备份」可把它保存为普通 JSON，再通过相同的导入流程恢复。再次覆盖其他进度前，可先下载想长期保留的备份。遇到核对失败时，助手保持暂停，已导入的数据留在原处供检查。

文件包含完整的游戏 v1 JSON，包括未拆库存、图鉴、保底、市场冷却和开包中途状态。读取时优先使用 `laplace:100bv:v1`，不存在时回退到旧键 `laplace:100bvtubers:v1`。导入采用整份替换。两台设备各自继续游玩后会形成两个独立进度。

## 源浏览器不支持油猴时怎样导出

只要能在**保存进度的原浏览器、原配置、游戏站点**查看本地存储，就能导出与助手兼容的文件。安装其他浏览器并打开同一网址会进入另一份存储空间。

### 只用手机导出

如果原浏览器已经装好助手，点「存档迁移 → 导出当前存档」，通过系统分享菜单将文件传给另一台手机。在目标手机的助手中选择文件，即可预览、备份并导入。这套迁移流程在 iPhone / iPad Safari 上理论可行，尚未经过本项目真机验证。下面两种方法供源端没有安装助手时使用。

**iPhone / iPad Safari 快捷指令导出（理论可行，未经真机验证）。** 根据 Apple 的快捷指令文档，可尝试从游戏标签页的分享菜单运行以下指令，把存档保存到「文件」。[Apple 操作指南](https://support.apple.com/en-asia/guide/shortcuts/apdb71a01d93/ios)

1. 在系统设置里为「快捷指令」开启「允许运行脚本」。新建快捷指令，打开「在共享表单中显示」，接收类型选择「Safari 浏览器网页」。
2. 添加「在网页上运行 JavaScript」，输入选「快捷指令输入」，用以下代码替换示例。接着添加「设定名称」，将上一步的结果命名为 `100bv-save.json`，最后添加「存储文件」。

```js
if (location.origin !== 'https://laplace.live') throw new Error('请在游戏页运行');
const raw = localStorage.getItem('laplace:100bv:v1') ?? localStorage.getItem('laplace:100bvtubers:v1');
if (!raw || JSON.parse(raw)?.v !== 1) throw new Error('当前页面没有可导出的 v1 存档');
completion(raw);
```

3. 回到能看到自己库存的 Safari 游戏标签页，点「分享」，选择刚建的快捷指令并保存文件。

**Android Chrome** 已在 Android 16、Chrome 158 真机验证。只需在手机上设置一次书签，以后可以重复使用。

1. 打开游戏，点 Chrome 右上角「⋮」中的星标，编辑新建的书签。将名称改为 `100bvsave`，将「网址」完整替换为下面一行，保留开头的 `javascript:` 并保存。
2. 回到有进度的游戏标签页，点地址栏，输入 `100bvsave`。在下拉列表点左侧带 **☆** 的同名书签。直接按键盘上的回车会走搜索流程。[Android Chrome 脚本书签操作示例](https://github.com/sissbruecker/linkding/blob/master/docs/src/content/docs/how-to.md)
3. 打开 Chrome「⋮ → 下载内容」或系统文件管理器的「Download」目录，找到 `100bv-save.json`，即可分享给目标手机。

```text
javascript:(()=>{try{if(location.origin!=='https://laplace.live')throw Error('请在游戏页运行');const raw=localStorage.getItem('laplace:100bv:v1')??localStorage.getItem('laplace:100bvtubers:v1');if(!raw||JSON.parse(raw)?.v!==1)throw Error('当前页面没有可导出的 v1 存档');const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='100bv-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}catch(e){alert(e.message)}})()
```

导出后先在目标端打开助手的导入预览，将库存、图鉴和已拆包数与源端对照，三项一致再确认覆盖。微信等应用内浏览器若没有站点数据导出或页面脚本入口，目前没有已验证的纯手机通用办法。

### 有电脑时通过网页检查器导出

| 源端 | 可行流程 |
| --- | --- |
| 电脑 Chrome / Edge | 打开游戏，按 F12，在 Application（应用）→ Local Storage（本地存储）→ `https://laplace.live` 找到当前键，缺失时看旧键。复制该项完整的**值**，粘贴到 UTF-8 文本文件，保存为 `100bv-save.json`。 |
| Android Chrome | 有电脑时，可按官方 USB 远程调试流程选中手机上的游戏标签页，在电脑端检查该标签页的 Local Storage，按上面的方法保存。设备和浏览器须允许调试。 |
| iPhone / iPad Safari | **理论可行，未经真机验证。** 有 Mac 时，可尝试开启 iOS Safari 的网页检查器，在 Mac 的 Safari 中选择设备上的游戏页，通过 Storage 查看并复制同一个值。 |
| 封闭的应用内浏览器 | 先确认宿主是否提供网页检查器、可检查的 WebView 或站点数据导出功能。如果这些入口都不可用，当前没有已验证的通用页面内导出流程。在系统浏览器中重新打开链接也不会带出原进度。 |

桌面 Chromium 的开发者工具也可以在**游戏页面自己的 Console** 中执行以下只读操作。复制的是 JSON 原文；不要再用引号包裹它。把文本另存为 JSON 后，先在目标端的导入预览中核对三项数量。

```js
const rawSave = localStorage.getItem('laplace:100bv:v1') ?? localStorage.getItem('laplace:100bvtubers:v1');
if (rawSave === null) throw new Error('当前站点没有 100BV 存档');
JSON.parse(rawSave);
copy(rawSave);
```

平台说明见 [Chrome 本地存储面板](https://developer.chrome.com/docs/devtools/storage/localstorage)、[Console 的 copy 函数](https://developer.chrome.com/docs/devtools/console/utilities)、[Android 远程调试](https://developer.chrome.com/docs/devtools/remote-debugging/) 和 [WebKit 网页检查器](https://webkit.org/web-inspector/enabling-web-inspector/)。

## 验证

在仓库根目录运行下列命令，需要 Node.js 和本机已安装的 Chrome 或 Edge。测试启动临时浏览器配置，访问本机模拟市场，直接加载交付的用户脚本。可通过环境变量 `BROWSER_BIN` 指定浏览器可执行文件，或用 `TEST_VIEWPORT=390,844` 检查窄屏窗口。

```sh
node --check 100bv-helper.user.js
node tests/run.mjs
node tests/migration.mjs
```

迁移测试使用 Node.js 24 和两款本机浏览器，可通过 `CHROME_BIN`、`EDGE_BIN` 指定可执行文件。测试在各自的临时配置中使用合成存档，将 Chrome 下载的文件交给 Edge 导入，再用 Edge 下载的目标备份在 Chrome 恢复。测试检查整份原文、刷新后的页面数据、备份失败与核对不符，并断言开包控件零点击。

无油猴路径也已用测试存档验证：在未加载助手的 Chrome 测试页，通过开发者工具存储面板所用的接口读取目标键，保存为 UTF-8 JSON，再由 Edge 导入并通过三项核对。

真实游戏页面已核实单个货位和五个基础包的领取反馈及库存增量。桌面 Chrome 和窄屏 Edge 使用模拟市场验证领取流程。迁移测试使用本机模拟游戏页面，Android Firefox 和 iOS Safari 的真机文件交互仍待验证。

2026-12-04 在 Android 16、Chrome 158.0.8127.107 上通过地址栏选择导出书签，分别下载了隔离测试页的合成存档和已有游戏标签页的真实存档。两份下载文件均与各自源数据的 UTF-8 原文逐字节一致。USB 用于驱动测试和比对文件，日常导出只需手机。

同一台手机的 Via 7.1.0（Android WebView 158）已实测安装与更新脚本。导入 Chrome 存档后，助手 1.1.1 从空库存主页自动进入真实市场，领取 6 个货架包和 5 个基础包。11 包全部入库，已拆包数保持不变，面板随后显示下次检查时间。

2026-12-04 在 Windows 桌面 Chrome 158 的真实游戏页验证了助手 1.3.0。32 级独立测试存档依次领到 10、20、30 级的三个黄金真实主播包。在 Windows 记录的 90 秒息屏区间内，助手还领取并核对了 5 个基础包。亮屏后，游戏存档中的两种库存分别为 3 包和 5 包，已拆数始终为 4。

## 许可

项目代码采用 [MIT 许可证](LICENSE)。
