const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

let clients = [];

// 服务名与 systemd 服务名映射（已更新）
const serviceStatusList = [
    { key: 'lidar',              display: '激光雷达',            systemd: 'uav_mid360.service' },
    { key: 'mapping',            display: '建图功能',            systemd: 'uav_fast_lio.service' },
    { key: 'rc',                display: 'RC',                 systemd: 'uav_rc_control.service' },
    { key: 'mavros',             display: 'uav_mavros',          systemd: 'uav_mavros.service' },
    { key: 'odom_converter',     display: 'uav_odom_converter',  systemd: 'uav_odom_converter.service' },
    { key: 'switch_to_mavros',   display: 'uav_switch_to_mavros',systemd: 'uav_switch_to_mavros.service' },
    { key: 'foxglove',           display: 'Foxglove',            systemd: 'uav_foxglove.service' },
];

const { exec } = require('child_process');

// SSE 连接端点
app.get('/events', (req, res) => {
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*'
    });

    res.write('retry: 10000\n\n');
    res.write(`data: {"message": "连接成功"}\n\n`);

    clients.push(res);
    console.log(`新客户端连接，当前连接数: ${clients.length}`);

    req.on('close', () => {
        clients = clients.filter(client => client !== res);
        console.log(`客户端断开，当前连接数: ${clients.length}`);
    });
});

// 每秒检测服务状态并推送到所有客户端
setInterval(() => {
    if (clients.length === 0) return;

    // 对每个要监测的服务进行检查
    const statusChecks = serviceStatusList.map(service =>
        new Promise(resolve => {
            exec(`systemctl is-active ${service.systemd}`, (error, stdout, stderr) => {
                // is-active 返回 'active\n' 代表服务运行
                const isActive = stdout.trim() === 'active';
                resolve([service.key, isActive]);
            });
        })
    );

    Promise.all(statusChecks).then(results => {
        const statusObj = {};
        results.forEach(([key, isActive]) => {
            statusObj[key] = isActive;
        });

        const statusMessage = `data: ${JSON.stringify({
            type: 'service-status',
            status: statusObj,
            timestamp: new Date().toISOString()
        })}\n\n`;

        clients.forEach(client => {
            try {
                client.write(statusMessage);
            } catch (error) {
                console.error('服务状态推送失败:', error.message);
            }
        });

        // 可选: 控制台日志
        console.log(`服务状态推送: ${JSON.stringify(statusObj)}`);
    });
}, 1000);

// ==================== 设备状态接收端点（已更新设备列表） ====================

/**
 * 接收单个设备状态更新
 * 请求体格式: {
 *   device: "lidar|mapping|rc|mavros|odom_converter|switch_to_mavros|foxglove",
 *   status: true|false,
 *   timestamp: "2024-01-01T00:00:00.000Z"
 * }
 */
app.post('/api/device-status', (req, res) => {
    const { device, status, timestamp } = req.body;

    if (!device || status === undefined) {
        console.log('❌ 收到无效的设备状态请求: 缺少必要字段');
        return res.status(400).json({
            error: '缺少必要字段: device 和 status 是必需的'
        });
    }

    // 中英文名称映射
    const deviceNames = {
        'lidar': '激光雷达',
        'mapping': '建图功能',
        'rc': 'RC',
        'mavros': 'uav_mavros',
        'odom_converter': 'uav_odom_converter',
        'switch_to_mavros': 'uav_switch_to_mavros',
        'foxglove': 'Foxglove'
    };

    // 设备对应的 systemd 命令（已更新）
    const deviceCommands = {
        'lidar': {
            true: 'sudo systemctl restart uav_mid360.service',
            false: 'sudo systemctl stop uav_mid360.service'
        },
        'mapping': {
            true: 'sudo systemctl restart uav_fast_lio.service',
            false: 'sudo systemctl stop uav_fast_lio.service'
        },
        'rc': {
            true: 'sudo systemctl restart uav_rc_control.service',
            false: 'sudo systemctl stop uav_rc_control.service'
        },
        'mavros': {
            true: 'sudo systemctl restart uav_mavros.service',
            false: 'sudo systemctl stop uav_mavros.service'
        },
        'odom_converter': {
            true: 'sudo systemctl restart uav_odom_converter.service',
            false: 'sudo systemctl stop uav_odom_converter.service'
        },
        'switch_to_mavros': {
            true: 'sudo systemctl restart uav_switch_to_mavros.service',
            false: 'sudo systemctl stop uav_switch_to_mavros.service'
        },
        'foxglove': {
            true: 'sudo systemctl restart uav_foxglove.service',
            false: 'sudo systemctl stop uav_foxglove.service'
        }
    };

    const deviceName = deviceNames[device] || device;
    const statusText = status ? '开启' : '关闭';
    const timeStr = timestamp ? new Date(timestamp).toLocaleString() : new Date().toLocaleString();

    console.log('收到设备状态请求 - 请求体:', req.body);
    console.log(`   - 设备: ${deviceName} (${device})`);
    console.log(`   - 状态: ${statusText}`);
    console.log(`   - 时间: ${timeStr}`);
    console.log(`   - 客户端IP: ${req.ip}`);

    let commandToRun = null;
    if (deviceCommands[device] !== undefined && deviceCommands[device][status] !== undefined) {
        commandToRun = deviceCommands[device][status];
    } else {
        commandToRun = 'echo 未知设备或未知状态';
    }

    exec(commandToRun, (error, stdout, stderr) => {
        if (error) {
            console.error(`❌ 执行命令失败: ${error.message}`);
        } else {
            console.log(`▶️ 执行命令: ${commandToRun}`);
            console.log(`📂 命令输出:\n${stdout}`);
            if (stderr) {
                console.error(`⚠️ 命令 stderr: ${stderr}`);
            }
        }
    });

    if (clients.length > 0) {
        const statusMessage = `data: ${JSON.stringify({
            type: 'device-status',
            device: device,
            status: status,
            timestamp: timestamp || new Date().toISOString()
        })}\n\n`;

        clients.forEach(client => {
            try {
                client.write(statusMessage);
            } catch (error) {
                console.error('转发状态失败:', error.message);
            }
        });

        console.log(`   - 已转发给 ${clients.length} 个SSE客户端`);
    }

    res.json({
        success: true,
        message: `设备状态已更新: ${deviceName} ${statusText}`,
        received: { device, status, timestamp }
    });
});

/**
 * 接收所有设备状态批量更新
 * 请求体格式: {
 *   lidar: true|false,
 *   mapping: true|false,
 *   rc: true|false,
 *   mavros: true|false,
 *   odom_converter: true|false,
 *   switch_to_mavros: true|false,
 *   foxglove: true|false,
 *   timestamp: "2024-01-01T00:00:00.000Z"
 * }
 */
app.post('/api/all-device-status', (req, res) => {
    // 解析批量状态参数（允许部分字段缺省）
    const { lidar, mapping, rc, mavros, odom_converter, switch_to_mavros, foxglove, timestamp } = req.body;

    // 设备 key -> 可读名称映射
    const deviceNames = {
        'lidar': '激光雷达',
        'mapping': '建图功能',
        'rc': 'RC',
        'mavros': 'uav_mavros',
        'odom_converter': 'uav_odom_converter',
        'switch_to_mavros': 'uav_switch_to_mavros',
        'foxglove': 'Foxglove'
    };

    // 格式化时间（优先使用上报时间）
    const timeStr = timestamp ? new Date(timestamp).toLocaleString() : new Date().toLocaleString();

    console.log('\n📊 收到批量设备状态更新:');
    console.log(`   - 时间: ${timeStr}`);
    console.log(`   - 客户端IP: ${req.ip}`);
    console.log('   - 设备状态:');

    // 仅收集本次请求携带的状态
    const allStatus = {};

    // 统一遍历表，便于日志与汇总（已更新设备列表）
    const devices = [
        { key: 'lidar', name: deviceNames.lidar, value: lidar },
        { key: 'mapping', name: deviceNames.mapping, value: mapping },
        { key: 'rc', name: deviceNames.rc, value: rc },
        { key: 'mavros', name: deviceNames.mavros, value: mavros },
        { key: 'odom_converter', name: deviceNames.odom_converter, value: odom_converter },
        { key: 'switch_to_mavros', name: deviceNames.switch_to_mavros, value: switch_to_mavros },
        { key: 'foxglove', name: deviceNames.foxglove, value: foxglove }
    ];

    // 记录日志并构造要转发的状态对象
    devices.forEach(device => {
        if (device.value !== undefined) {
            const statusText = device.value ? '开启' : '关闭';
            console.log(`     ${device.name}: ${statusText}`);
            allStatus[device.key] = device.value;
        } else {
            console.log(`     ${device.name}: 未指定`);
        }
    });

    // 有SSE客户端且有有效状态时才转发
    if (clients.length > 0 && Object.keys(allStatus).length > 0) {
        const statusMessage = `data: ${JSON.stringify({
            type: 'all-device-status',
            status: allStatus,
            timestamp: timestamp || new Date().toISOString()
        })}\n\n`;

        // 逐个推送给已连接的SSE客户端
        clients.forEach(client => {
            try {
                client.write(statusMessage);
            } catch (error) {
                console.error('转发批量状态失败:', error.message);
            }
        });

        console.log(`   - 已转发给 ${clients.length} 个SSE客户端`);
    }

    // 回包确认
    res.json({
        success: true,
        message: '批量设备状态已更新',
        received: { lidar, mapping, rc, mavros, odom_converter, switch_to_mavros, foxglove, timestamp }
    });
});

/**
 * 获取当前所有设备状态
 */
app.get('/api/device-status', (req, res) => {
    console.log('\n🔍 收到设备状态查询请求');
    console.log(`   - 客户端IP: ${req.ip}`);

    // 提供默认状态数据（已更新设备列表）
    res.json({
        lidar: false,
        mapping: false,
        rc: false,
        mavros: false,
        odom_converter: false,
        switch_to_mavros: false,
        foxglove: false,
        timestamp: new Date().toISOString()
    });
});

// 基础路由
app.get('/', (req, res) => {
    console.log(`\n👋 根路径访问 - IP: ${req.ip}`);
    res.json({
        message: '欢迎访问 UAV 后端 API',
        endpoints: {
            events: '/events - SSE连接',
            deviceStatus: '/api/device-status - 设备状态管理'
        }
    });
});

// 启动服务器
app.listen(PORT, '0.0.0.0', () => {
    console.log('\n🚀 ==================================');
    console.log('   外设指挥中心后端服务已启动');
    console.log('=====================================');
    console.log(`服务器运行在:`);
    console.log(`- 本地: http://localhost:${PORT}`);

    const { networkInterfaces } = require('os');
    const nets = networkInterfaces();

    for (const name of Object.keys(nets)) {
        for (const net of nets[name]) {
            if (net.family === 'IPv4' && !net.internal) {
                console.log(`- 网络: http://${net.address}:${PORT}`);
            }
        }
    }
    console.log('=====================================\n');
});