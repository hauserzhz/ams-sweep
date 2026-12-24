// Keep simulation data, file names and protocol values independent of display language.
const ui = (() => {
  const zh = {
    'AMS · Spectre Simulation dashboard':'AMS · Spectre 仿真仪表盘',
    'simulation dashboard':'仿真仪表盘',
    'Reading server status...':'正在获取服务器状态…',
    'Refreshed at {0} · 1 batch':'更新于 {0} · 共 1 个批次',
    'Refreshed at {0} · {1} batches':'更新于 {0} · 共 {1} 个批次',
    'Batches':'仿真批次',
    'Local results · AMS Sweep':'本地结果 · AMS Sweep',
    'Refresh every {0} seconds':'每 {0} 秒刷新',
    'Refreshing local status':'正在刷新本地状态',
    'View batch files ↗':'查看批次文件 ↗',
    'View status JSON ↗':'查看状态 JSON ↗',
    'Measurements':'测量结果',
    'Export metrics as CSV ↓':'导出指标 CSV ↓',
    'Edit Calculator expressions':'编辑 Calculator 表达式',
    'Enter one Name = expression per line. Recalculate reads the full batch CSV without launching a simulation.':'每行输入“指标名 = 表达式”。重新计算会读取当前批次的完整 CSV，不会启动仿真。',
    'Measurement expressions':'测量表达式',
    'Recalculate':'重新计算',
    'Restore batch results':'恢复批次结果',
    'Download measurements.json ↓':'下载 measurements.json ↓',
    'Previews last until you reload or switch batches. Save the downloaded file in your testbench directory to use it on the next sweep.':'刷新页面或切换批次后，预览会消失。将下载的文件放入测试台目录，即可用于下次扫描。',
    'Select a column to sort or a row to view its waveform. Orange cells explain errors.':'点击列标题排序，点击数据行查看对应波形。橙色单元格显示错误原因。',
    'Signal':'信号','Point':'仿真点','Download CSV ↓':'下载 CSV ↓',
    'Download {0} CSV ↓':'下载 {0} 的 CSV ↓','Integrations':'集成项目',
    'Compare first 9 points':'对比前 9 个点',
    'Completed':'已完成','Succeeded':'成功','Failed':'失败','Points with waveforms':'可查看波形的点数',
    'Sweep parameters':'扫描参数','Simulation':'仿真','Parsing':'解析',
    'No waveforms available':'暂无波形','Frequency (Hz) · magnitude':'频率 (Hz) · 幅值',
    'Time (ns)':'时间 (ns)','Sweep':'扫描变量',
    'Live status':'实时状态','Sampling...':'正在采样…','Refresh':'刷新',
    'SSH online · Virtuoso {0} processes':'SSH 在线 · {0} 个 Virtuoso 进程',
    'SSH unavailable or not configured':'SSH 未配置或不可用',
    'Active tool':'当前执行工具','Spectre processes':'Spectre 进程',
    '{0} running':'{0} 个运行中','Idle':'空闲','Round / block limit':'当前轮次 / 本段截止轮次',
    'AMS concurrent points / limit':'并行仿真点 / 上限','VM CPU':'虚拟机 CPU','VM memory':'虚拟机内存',
    'AMS batch memory / limit':'批次内存 / 上限','Activity':'当前操作','Batch':'批次','cores':'核',
    'Status reflects processes at sample time. Bridge connection checks are excluded. Short commands may finish between samples.':'按采样时的进程识别当前工具。Bridge 连接探测不计入操作，短命令可能在两次采样之间完成。',
    'Update failed. Check the local server.':'刷新失败，请检查本地服务。','No live data':'暂无实时数据',
    'Open live dashboard ↗':'打开实时仪表盘 ↗','Offline view shows history only. Run node panel.mjs.':'离线模式仅展示历史数据。请运行 node panel.mjs。',
    'Connected':'已连接','Not configured':'未配置','Local port disconnected':'本地端口未连接',
    'Connection refused':'连接被拒绝','No response':'未响应','Probe failed':'探测失败',
    'Other Spectre':'其他 Spectre 进程','No jobs detected':'未检测到任务','Partial status':'状态不完整',
    'Simulating':'仿真中','Starting or finishing':'准备或收尾','Bridge command active':'正在执行 Bridge 命令',
    'External simulation':'外部仿真','SSH Probe failed':'SSH 探测失败','Local viewer':'本地查看模式',
    'No remote server configured':'未配置远程服务器',
    'Simulation settings':'仿真设置','Edit settings':'调整参数','Hide settings':'收起设置','Simulation engine':'仿真工具',
    'Define sweep variables and ranges in the project configuration. These settings apply to new jobs only.':'在项目配置中指定扫描变量和范围。这里的设置仅用于新任务。',
    'All points in a batch share its resource limits. The server may impose lower limits.':'同一批次的所有仿真点共享资源额度。实际可用额度还受服务器限制。',
    'Save settings':'保存设置','Undo changes':'撤销修改','Restore defaults':'恢复默认值',
    'Opening HTML directly is read-only. To edit, run node panel.mjs.':'直接打开 HTML 时仅供查看。编辑设置请运行 node panel.mjs。',
    'Open local dashboard ↗':'打开本地仪表盘 ↗',
    'Optimization and approval':'优化与审批','Rounds per approval':'每次批准运行轮数',
    'One batch counts as one round. Approve another block to continue after this limit.':'每批算一轮。达到上限后，需要再次批准才能继续。',
    'Convergence patience':'连续收敛轮数',
    'Stop after this many consecutive rounds below the minimum improvement set in the objective.':'最佳结果连续这么多轮未达到目标配置中的最小改善幅度时，提前停止。',
    'Hours per block':'每段运行时间上限（小时）',
    'Includes queue and analysis time. Expiry stops new submissions. Submitted jobs may continue.':'包含排队和分析时间。到期后停止提交新任务，已提交的任务可能继续运行。',
    'Compute resources':'计算资源','Parallel simulations':'最大并行仿真数',
    'Maximum number of points running at once. Additional points wait in the queue.':'同时运行的仿真点数量上限，其余仿真点排队。',
    'CPU cores':'CPU 核心数','Logical CPU limit for the entire batch, subject to server quotas.':'整个批次共享的逻辑 CPU 核心数上限，受服务器配额限制。',
    'Memory limit (GiB)':'内存上限 (GiB)','Shared by all points. Exceeding this limit may terminate simulations.':'所有仿真点共享。超过上限可能导致仿真进程被终止。',
    'Swap limit (GiB)':'交换空间上限 (GiB)','Additional disk-backed memory. Enter 0 to disable swap. Frequent swapping slows simulations.':'额外可用的磁盘交换空间。填 0 禁用，频繁交换会减慢仿真。',
    'Threads per point':'单点仿真线程数','Threads per Spectre point. Multiply by parallel simulations to estimate total demand.':'每个 Spectre 仿真点请求的线程数。乘以并行仿真数可估算总线程需求。',
    'Batches and timeouts':'批次与超时','Points per batch':'单批最大仿真点数',
    'Maximum combinations including queued points. Larger batches are rejected.':'每批允许的参数组合总数，含排队的点。超出时拒绝提交。',
    'Point timeout (seconds)':'单点超时时间（秒）',
    'Base runtime limit. License waits may extend it. A final timeout terminates that point.':'单个仿真点的基础时限。等待许可证时可能延长，最终超时会终止该点。',
    'Run Spectre sweeps and optimization. View results here.':'执行 Spectre 参数扫描与闭环优化，在本仪表盘查看结果。',
    'Use Bridge to run a Maestro session. View results in Virtuoso and manage resources, sweeps and concurrency in Maestro itself. Saving does not connect or launch a simulation.':'通过 Bridge 运行 Maestro 会话。在 Virtuoso 中查看结果，在 Maestro 中管理资源、扫描和并行设置。保存设置不会连接或启动仿真。',
    'Save settings to apply':'保存设置后生效','Selected Virtuoso Bridge Lite · Maestro':'已选 Virtuoso Bridge Lite · Maestro',
    'AMS Runner · {0} rounds per approval · {1} parallel · {2} cores / {3} GiB':'AMS Runner · 每 {0} 轮审批 · {1} 并行 · {2} 核 / {3} GiB',
    'Unsaved changes':'尚未保存','Changes discarded':'已撤销修改','Defaults loaded. Save settings to apply.':'已恢复默认值，保存设置后生效。',
    'Settings saved for new jobs. No simulation started.':'设置已保存，将用于新任务。未启动仿真。',
    'Optimization':'优化','Updated':'更新于','Run':'任务','Round {0}':'第 {0} 轮','Parameters':'参数','View':'查看',
    'Submissions paused. To approve the next block, run':'已暂停提交。批准下一段请运行',
    'Awaiting approval':'等待人工批准','Stop requested':'已请求停止','Time budget exhausted':'已达到时间上限',
    'Codex is selecting a candidate':'Codex 正在选择候选','Submitting':'正在提交','Waiting for waveforms':'等待波形',
    'Waveforms ready':'波形已就绪','Check simulation and parsing logs':'检查仿真和解析日志','Paused':'暂停',
    'Target reached':'已达目标','Insufficient improvement':'连续改善不足','No candidates left':'候选已用完',
    'Waiting for monitor':'等待监视','Syncing':'正在同步','Simulation error':'仿真异常','Fetching waveforms':'正在取回波形',
    'Incomplete parse':'解析不完整','Monitoring':'监视中','Sync failed. Check logs.':'同步失败，请检查日志。',
    'Archived':'已归档','Completed (archive)':'已完成（归档）',
    'queued':'排队中','pending':'等待中','running':'运行中','success':'成功','succeeded':'成功',
    'failed':'失败','failure':'失败','completed':'已完成','partial':'部分成功','error':'错误','unknown':'未知',
    'cancelled':'已取消','canceled':'已取消','timeout':'超时','starting':'正在启动',
    'Expected Name = expression':'请输入“指标名 = 表达式”','Enter at least one metric':'请至少输入一个指标',
    'Loading...':'正在读取…','Parameter':'参数','Preview':'本地预览','Saved results':'批次结果',
    '1 point · {0} to review':'1 个点 · {0} 个点需检查',
    '{0} points · {1} to review':'{0} 个点 · {1} 个点需检查','No measurements yet':'尚未计算',
    'Edited · showing previous results':'已编辑 · 下方仍为上次结果','Computing from full data...':'正在计算完整数据…',
    'Calculation failed':'计算失败','results unchanged':'结果未更新',
    'Another calculation is running. Try again shortly.':'另一项计算正在运行，请稍后重试。',
    'Expressions too long':'表达式过长','Calculation failed or timed out. Run the CLI to inspect the data.':'计算失败或超时，请使用命令行检查完整数据。',
    'Configuration too large':'配置过长','Settings changed in another window. Reload the page.':'其他窗口已修改设置，请刷新页面。',
    'Check points (max 2000) / threads <= cores':'仿真点数不能超过 2000，单点线程数不能超过 CPU 核心数。',
    'Expected 1–64 measurements':'请设置 1 到 64 个指标','Division by zero':'除数为零','No matching crossing':'未找到符合条件的交越点',
    'Invalid clip interval':'截取区间无效','Expected finite real value':'应返回有限实数','Expected waveform':'需要波形',
    'Expected real waveform':'需要实数波形','Expected real input':'需要实数输入','Expected quoted signal':'请用引号括起信号名',
    'Axes differ, align waveforms first':'横轴不一致，请先对齐波形','Need at least two samples':'至少需要两个采样点',
    'Phase undefined at zero':'零幅值时相位无定义','Expected separator':'缺少参数分隔符','Expected )':'缺少右括号',
    'Missing operand':'缺少操作数','Formula too long':'公式过长','Failed to fetch':'请求失败，请检查本地服务',
    'Expected formula up to 2048 characters':'表达式长度上限为 2048 个字符','Missing or inconsistent sample':'样本缺失或不一致',
    'Expected single cross, nonzero index and rising/falling/either':'仅支持单次交越，序号不能为零，方向应为 rising、falling 或 either',
    'Invalid waveform length':'波形长度无效','Axis must be strictly increasing':'横轴必须严格递增',
    'Use a separate DC sweep':'请单独执行直流扫描','Missing AC axis':'缺少交流频率轴','Real powers only':'幂运算仅支持实数',
    'Expected numeric parameter':'需要数值参数','Empty PSF index':'PSF 索引为空','PSF parse failed':'PSF 解析失败'
  }
  const prefixes = {
    'Duplicate metric':'重复指标','Unsupported function':'不支持的函数','Invalid metric':'无效指标',
    'Missing signal':'缺少信号','Missing parameter':'缺少参数','Outside waveform at':'超出波形范围',
    'Failed dependency':'依赖指标计算失败','Circular reference':'循环引用','Wrong argument count for':'参数数量不正确',
    'Invalid character at':'无效字符位置','Unexpected':'意外的符号','Cannot read':'无法读取','Invalid':'无效设置',
    'Connection retry':'重试连接','Metric':'指标值'
  }
  const key = 'ams-sweep.language'
  let locale = 'en'
  try { locale = localStorage.getItem(key) || '' } catch { locale = '' }
  if (!['en','zh-CN'].includes(locale)) locale = /^zh/i.test(navigator.language) ? 'zh-CN' : 'en'

  function t(label,...args) {
    const format = locale==='zh-CN' && Object.hasOwn(zh,label) ? zh[label] : label
    return args.length ? format.replace(/\{(\d+)\}/g,(_,i)=>String(args[i])) : format
  }
  function status(text) {
    if (locale==='en' || typeof text!=='string') return text
    if (Object.hasOwn(zh,text)) return zh[text]
    if (text.includes(' · ')) return text.split(' · ').map(status).join(' · ')
    const at=text.indexOf(': ')
    if (at>=0) return text.slice(0,at+2)+status(text.slice(at+2))
    for (const [prefix,label] of Object.entries(prefixes))
      if (text.startsWith(prefix+' ')) return label+' '+text.slice(prefix.length+1)
    return text
  }

  // Bind display text only. Never rebuild forms or change the underlying values.
  const bindings = new WeakMap()
  function bind(node,value,property='textContent') {
    if (!bindings.has(node)) {
      bindings.set(node,new Map())
      node.setAttribute('data-localized','')
    }
    const render=()=>{ node[property]=typeof value==='function'?value():status(value) }
    bindings.get(node).set(property,render)
    render()
    return node
  }
  function labels(root) {
    for(const node of root.querySelectorAll('[data-label]')) bind(node,node.textContent.trim())
    for(const node of root.querySelectorAll('[data-aria]')) bind(node,node.getAttribute('aria-label'),'ariaLabel')
  }
  function apply(lang) {
    locale=lang
    document.documentElement.lang=lang
    for(const button of document.querySelectorAll('[data-locale]'))
      button.setAttribute('aria-pressed',String(button.dataset.locale===lang))
    for(const node of document.querySelectorAll('[data-localized]'))
      bindings.get(node)?.forEach(render=>render())
    document.dispatchEvent(new Event('ams-language'))
  }
  function init() {
    for(const button of document.querySelectorAll('[data-locale]')){
      button.onclick=()=>{
        const lang=button.dataset.locale
        try { localStorage.setItem(key,lang) } catch { /* storage is optional */ }
        apply(lang)
      }
    }
    apply(locale)
  }
  return {t,status,bind,labels,init}
})()
