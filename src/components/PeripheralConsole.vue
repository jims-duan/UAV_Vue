<template>
  <!-- 外设指挥中心 - 雷达、建图、RC、无人机服务、Foxglove 控制面板 -->
  <div class="control-panel" :class="{ connected: isConnected }">
    <div class="panel-header">
      <div class="header-left">
        <h3 class="panel-title">⚙️ 外设控制中心</h3>
        <span class="panel-subtitle">雷达 · 建图 · RC · 无人机服务 · Foxglove</span>
      </div>
      <div class="header-right">
        <span class="connection-status" :class="{ online: isConnected }">
          {{ isConnected ? '已连接' : '未连接' }}
        </span>
        <span class="badge" :class="{ online: isConnected }">
          {{ isConnected ? '在线' : '连接中...' }}
        </span>
      </div>
    </div>

    <div class="control-items">
      <!-- 激光雷达控制项 -->
      <div class="control-item" :class="{ 'item-active': lidarEnabled }">
        <div class="item-info">
          <span class="item-icon">📡</span>
          <span class="item-label">激光雷达</span>
          <span class="item-status" :class="{ 'status-on': lidarEnabled, 'status-off': !lidarEnabled }">
            {{ lidarEnabled ? '已开启' : '已关闭' }}
          </span>
        </div>
        <div class="checkbox-wrapper" @click="toggleLidar">
          <div class="checkbox" :class="{ 'checkbox-checked': lidarEnabled }">
            <span class="checkmark" v-if="lidarEnabled">✓</span>
          </div>
        </div>
      </div>

      <!-- 建图功能控制项 -->
      <div class="control-item" :class="{ 'item-active': mappingEnabled }">
        <div class="item-info">
          <span class="item-icon">🗺️</span>
          <span class="item-label">建图功能</span>
          <span class="item-status" :class="{ 'status-on': mappingEnabled, 'status-off': !mappingEnabled }">
            {{ mappingEnabled ? '已开启' : '已关闭' }}
          </span>
        </div>
        <div class="checkbox-wrapper" @click="toggleMapping">
          <div class="checkbox" :class="{ 'checkbox-checked': mappingEnabled }">
            <span class="checkmark" v-if="mappingEnabled">✓</span>
          </div>
        </div>
      </div>

      <!-- RC 控制项 -->
      <div class="control-item" :class="{ 'item-active': rcEnabled }">
        <div class="item-info">
          <span class="item-icon">🛰️</span>
          <span class="item-label">RC</span>
          <span class="item-status" :class="{ 'status-on': rcEnabled, 'status-off': !rcEnabled }">
            {{ rcEnabled ? '已开启' : '已关闭' }}
          </span>
        </div>
        <div class="checkbox-wrapper" @click="togglerc">
          <div class="checkbox" :class="{ 'checkbox-checked': rcEnabled }">
            <span class="checkmark" v-if="rcEnabled">✓</span>
          </div>
        </div>
      </div>

      <!-- uav_mavros.service 控制项 -->
      <div class="control-item" :class="{ 'item-active': mavrosEnabled }">
        <div class="item-info">
          <span class="item-icon">✈️</span>
          <span class="item-label">uav_mavros</span>
          <span class="item-status" :class="{ 'status-on': mavrosEnabled, 'status-off': !mavrosEnabled }">
            {{ mavrosEnabled ? '已开启' : '已关闭' }}
          </span>
        </div>
        <div class="checkbox-wrapper" @click="toggleMavros">
          <div class="checkbox" :class="{ 'checkbox-checked': mavrosEnabled }">
            <span class="checkmark" v-if="mavrosEnabled">✓</span>
          </div>
        </div>
      </div>

      <!-- uav_odom_converter.service 控制项 -->
      <div class="control-item" :class="{ 'item-active': odomConverterEnabled }">
        <div class="item-info">
          <span class="item-icon">🔄</span>
          <span class="item-label">uav_odom_converter</span>
          <span class="item-status" :class="{ 'status-on': odomConverterEnabled, 'status-off': !odomConverterEnabled }">
            {{ odomConverterEnabled ? '已开启' : '已关闭' }}
          </span>
        </div>
        <div class="checkbox-wrapper" @click="toggleOdomConverter">
          <div class="checkbox" :class="{ 'checkbox-checked': odomConverterEnabled }">
            <span class="checkmark" v-if="odomConverterEnabled">✓</span>
          </div>
        </div>
      </div>

      <!-- uav_switch_to_mavros.service 控制项 -->
      <div class="control-item" :class="{ 'item-active': switchToMavrosEnabled }">
        <div class="item-info">
          <span class="item-icon">🔀</span>
          <span class="item-label">uav_switch_to_mavros</span>
          <span class="item-status" :class="{ 'status-on': switchToMavrosEnabled, 'status-off': !switchToMavrosEnabled }">
            {{ switchToMavrosEnabled ? '已开启' : '已关闭' }}
          </span>
        </div>
        <div class="checkbox-wrapper" @click="toggleSwitchToMavros">
          <div class="checkbox" :class="{ 'checkbox-checked': switchToMavrosEnabled }">
            <span class="checkmark" v-if="switchToMavrosEnabled">✓</span>
          </div>
        </div>
      </div>

      <!-- Foxglove 控制项 -->
      <div class="control-item" :class="{ 'item-active': foxgloveEnabled }">
        <div class="item-info">
          <span class="item-icon">🦊</span>
          <span class="item-label">Foxglove</span>
          <span class="item-status" :class="{ 'status-on': foxgloveEnabled, 'status-off': !foxgloveEnabled }">
            {{ foxgloveEnabled ? '已开启' : '已关闭' }}
          </span>
        </div>
        <div class="checkbox-wrapper" @click="toggleFoxglove">
          <div class="checkbox" :class="{ 'checkbox-checked': foxgloveEnabled }">
            <span class="checkmark" v-if="foxgloveEnabled">✓</span>
          </div>
        </div>
      </div>
    </div>
    <!-- 状态摘要已去除 -->
  </div>
</template>

<script>
export default {
  name: 'PeripheralConsole',
  
  data() {
    return {
      // 激光雷达开关状态
      lidarEnabled: false,
      // 建图功能开关状态
      mappingEnabled: false,
      // RC开关状态
      rcEnabled: false,
      // uav_mavros.service 开关状态
      mavrosEnabled: false,
      // uav_odom_converter.service 开关状态
      odomConverterEnabled: false,
      // uav_switch_to_mavros.service 开关状态
      switchToMavrosEnabled: false,
      // Foxglove开关状态
      foxgloveEnabled: false,
      
      // 连接状态标志
      isConnected: false,
      
      // Server-Sent Events 连接对象
      eventSource: null,
      
      // 服务器端口号
      serverPort: '3000',
      
      // 自动连接尝试的IP地址列表
      autoConnectAttempts: [
        'localhost',
        '127.0.0.1',
        window.location.hostname,
      ],
      
      // 当前连接的IP
      currentIp: null,
      
      // 是否正在手动重连
      isReconnecting: false,
      
      // 重连定时器
      reconnectTimer: null,
      
      // 发送状态时的加载标志
      sending: false,

      // 标记状态是否来自服务端，避免回写触发命令
      isRemoteUpdate: false
    }
  },

  computed: {
    // 计算已开启的设备数量
    activeCount() {
      return [
        this.lidarEnabled, 
        this.mappingEnabled, 
        this.rcEnabled, 
        this.mavrosEnabled,
        this.odomConverterEnabled,
        this.switchToMavrosEnabled,
        this.foxgloveEnabled
      ].filter(Boolean).length
    }
  },

  watch: {
    // 监听雷达状态变化
    lidarEnabled(newVal) {
      console.log(`激光雷达 ${newVal ? '开启' : '关闭'}`)
      this.$emit('lidar-change', newVal)
      this.emitAllStatus()
      if (this.isConnected && !this.isRemoteUpdate) {
        this.sendDeviceStatus('lidar', newVal)
      }
    },
    // 监听建图状态变化
    mappingEnabled(newVal) {
      console.log(`建图功能 ${newVal ? '开启' : '关闭'}`)
      this.$emit('mapping-change', newVal)
      this.emitAllStatus()
      if (this.isConnected && !this.isRemoteUpdate) {
        this.sendDeviceStatus('mapping', newVal)
      }
    },
    // 监听RC状态变化
    rcEnabled(newVal) {
      console.log(`RC ${newVal ? '开启' : '关闭'}`)
      this.$emit('rc-change', newVal)
      this.emitAllStatus()
      if (this.isConnected && !this.isRemoteUpdate) {
        this.sendDeviceStatus('rc', newVal)
      }
    },
    // 监听uav_mavros状态变化
    mavrosEnabled(newVal) {
      console.log(`uav_mavros ${newVal ? '开启' : '关闭'}`)
      this.$emit('mavros-change', newVal)
      this.emitAllStatus()
      if (this.isConnected && !this.isRemoteUpdate) {
        this.sendDeviceStatus('mavros', newVal)
      }
    },
    // 监听uav_odom_converter状态变化
    odomConverterEnabled(newVal) {
      console.log(`uav_odom_converter ${newVal ? '开启' : '关闭'}`)
      this.$emit('odom-converter-change', newVal)
      this.emitAllStatus()
      if (this.isConnected && !this.isRemoteUpdate) {
        this.sendDeviceStatus('odom_converter', newVal)
      }
    },
    // 监听uav_switch_to_mavros状态变化
    switchToMavrosEnabled(newVal) {
      console.log(`uav_switch_to_mavros ${newVal ? '开启' : '关闭'}`)
      this.$emit('switch-to-mavros-change', newVal)
      this.emitAllStatus()
      if (this.isConnected && !this.isRemoteUpdate) {
        this.sendDeviceStatus('switch_to_mavros', newVal)
      }
    },
    // 监听Foxglove状态变化
    foxgloveEnabled(newVal) {
      console.log(`Foxglove ${newVal ? '开启' : '关闭'}`)
      this.$emit('foxglove-change', newVal)
      this.emitAllStatus()
      if (this.isConnected && !this.isRemoteUpdate) {
        this.sendDeviceStatus('foxglove', newVal)
      }
    }
  },

  mounted() {
    this.startAutoConnect()
  },

  beforeUnmount() {
    this.closeConnection()
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
    }
  },

  methods: {
    // 切换激光雷达状态
    toggleLidar() {
      this.lidarEnabled = !this.lidarEnabled
    },
    
    // 切换建图功能状态
    toggleMapping() {
      this.mappingEnabled = !this.mappingEnabled
    },

    // 切换RC状态
    togglerc() {
      this.rcEnabled = !this.rcEnabled
    },

    // 切换uav_mavros状态
    toggleMavros() {
      this.mavrosEnabled = !this.mavrosEnabled
    },

    // 切换uav_odom_converter状态
    toggleOdomConverter() {
      this.odomConverterEnabled = !this.odomConverterEnabled
    },

    // 切换uav_switch_to_mavros状态
    toggleSwitchToMavros() {
      this.switchToMavrosEnabled = !this.switchToMavrosEnabled
    },

    // 切换Foxglove状态
    toggleFoxglove() {
      this.foxgloveEnabled = !this.foxgloveEnabled
    },

    // 发射所有设备状态（用于批量更新）
    emitAllStatus() {
      this.$emit('all-status-change', {
        lidar: this.lidarEnabled,
        mapping: this.mappingEnabled,
        rc: this.rcEnabled,
        mavros: this.mavrosEnabled,
        odom_converter: this.odomConverterEnabled,
        switch_to_mavros: this.switchToMavrosEnabled,
        foxglove: this.foxgloveEnabled
      })
    },

    // ==================== 连接相关方法 ====================
    
    async startAutoConnect() {
      for (let ip of this.autoConnectAttempts) {
        if (await this.testAndConnect(ip)) return
        await new Promise(resolve => setTimeout(resolve, 50))
      }
    },
    
    async testAndConnect(ip) {
      try {
        const response = await fetch(`http://${ip}:${this.serverPort}/`, { 
          signal: AbortSignal.timeout(1000) 
        })
        
        if (response.ok) {
          this.currentIp = ip
          this.establishSSEConnection(ip)
          return true
        }
      } catch (error) {
        console.log(`连接 ${ip} 失败`)
      }
      return false
    },
    
    establishSSEConnection(ip) {
      // 关闭现有连接
      this.closeConnection()
      
      // 创建新连接
      this.eventSource = new EventSource(`http://${ip}:${this.serverPort}/events`)
      
      this.eventSource.onopen = () => {
        console.log('SSE连接已打开')
        this.isConnected = true
        this.isReconnecting = false
      }
      
      this.eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          console.log('收到服务器消息:', data)
          // 可以根据需要处理服务器下发的状态更新
          // 例如：如果服务器下发设备状态，可以更新本地状态
          if (data.type === 'device-status') {
            this.updateDeviceStatus(data)
          } else if (data.type === 'all-device-status' && data.status) {
            this.applyStatusUpdate(data.status)
          } else if (data.type === 'service-status' && data.status) {
            this.applyStatusUpdate(data.status)
          }
        } catch (error) {
          console.error('解析数据失败:', error)
        }
      }
      
      this.eventSource.onerror = (error) => {
        console.log('SSE连接错误:', error)
        
        // 更新连接状态
        this.isConnected = false
        
        // 检查EventSource的readyState
        if (this.eventSource && this.eventSource.readyState === EventSource.CLOSED) {
          console.log('连接已关闭，尝试重连...')
          this.handleReconnection()
        } else if (this.eventSource && this.eventSource.readyState === EventSource.CONNECTING) {
          console.log('正在尝试重连...')
        }
      }
    },
    
    handleReconnection() {
      // 避免重复重连
      if (this.isReconnecting) return
      
      this.isReconnecting = true
      
      // 关闭当前连接
      this.closeConnection()
      
      // 使用定时器重连，避免过于频繁
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer)
      }
      
      this.reconnectTimer = setTimeout(() => {
        console.log('尝试重新连接...')
        if (this.currentIp) {
          // 先尝试使用之前的IP
          this.testAndConnect(this.currentIp).then(success => {
            if (!success) {
              // 如果之前的IP失败，遍历所有IP
              this.startAutoConnect()
            }
          })
        } else {
          this.startAutoConnect()
        }
        this.isReconnecting = false
      }, 3000) // 3秒后重连
    },
    
    closeConnection() {
      if (this.eventSource) {
        // 移除所有事件监听器
        this.eventSource.onopen = null
        this.eventSource.onmessage = null
        this.eventSource.onerror = null
        this.eventSource.close()
        this.eventSource = null
      }
    },

    // ==================== 设备状态发送方法 ====================
    
    // 向后端发送设备状态
    async sendDeviceStatus(device, status) {
      // 避免重复发送
      if (this.sending || !this.currentIp) return
      
      this.sending = true
      
      try {
        const response = await fetch(`http://${this.currentIp}:${this.serverPort}/api/device-status`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            device: device,
            status: status,
            timestamp: new Date().toISOString()
          })
        })
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }
        
        const data = await response.json()
        console.log(`设备状态发送成功: ${device} = ${status}`, data)
        
      } catch (error) {
        console.error(`发送设备状态失败 (${device}):`, error)
      } finally {
        this.sending = false
      }
    },

    // 批量发送所有设备状态
    async sendAllStatus() {
      if (!this.currentIp) return
      
      const status = {
        lidar: this.lidarEnabled,
        mapping: this.mappingEnabled,
        rc: this.rcEnabled,
        mavros: this.mavrosEnabled,
        odom_converter: this.odomConverterEnabled,
        switch_to_mavros: this.switchToMavrosEnabled,
        foxglove: this.foxgloveEnabled,
        timestamp: new Date().toISOString()
      }
      
      try {
        const response = await fetch(`http://${this.currentIp}:${this.serverPort}/api/all-device-status`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(status)
        })
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }
        
        const data = await response.json()
        console.log('所有设备状态发送成功', data)
        
      } catch (error) {
        console.error('发送所有设备状态失败:', error)
      }
    },

    // 根据服务器下发的消息更新设备状态
    updateDeviceStatus(data) {
      if (!data || data.device === undefined) return
      this.applyStatusUpdate({ [data.device]: data.status })
    },

    // 应用服务器下发的批量状态，避免回写触发命令
    applyStatusUpdate(status) {
      if (!status || typeof status !== 'object') return
      this.isRemoteUpdate = true
      if (status.lidar !== undefined) this.lidarEnabled = status.lidar
      if (status.mapping !== undefined) this.mappingEnabled = status.mapping
      if (status.rc !== undefined) this.rcEnabled = status.rc
      if (status.mavros !== undefined) this.mavrosEnabled = status.mavros
      if (status.odom_converter !== undefined) this.odomConverterEnabled = status.odom_converter
      if (status.switch_to_mavros !== undefined) this.switchToMavrosEnabled = status.switch_to_mavros
      if (status.foxglove !== undefined) this.foxgloveEnabled = status.foxglove
      this.isRemoteUpdate = false
    },

    // 重置所有开关
    resetAll() {
      this.lidarEnabled = false
      this.mappingEnabled = false
      this.rcEnabled = false
      this.mavrosEnabled = false
      this.odomConverterEnabled = false
      this.switchToMavrosEnabled = false
      this.foxgloveEnabled = false
      // 发送重置后的状态
      if (this.isConnected) {
        this.sendAllStatus()
      }
    },

    // 批量设置状态
    setAllStatus(status) {
      if (status.lidar !== undefined) this.lidarEnabled = status.lidar
      if (status.mapping !== undefined) this.mappingEnabled = status.mapping
      if (status.rc !== undefined) this.rcEnabled = status.rc
      if (status.mavros !== undefined) this.mavrosEnabled = status.mavros
      if (status.odom_converter !== undefined) this.odomConverterEnabled = status.odom_converter
      if (status.switch_to_mavros !== undefined) this.switchToMavrosEnabled = status.switch_to_mavros
      if (status.foxglove !== undefined) this.foxgloveEnabled = status.foxglove
      // 发送批量设置后的状态
      if (this.isConnected) {
        this.sendAllStatus()
      }
    }
  }
}
</script>

<style scoped>
/* 控制面板容器 - 现代卡片风格 */
.control-panel {
  background: white;
  border-radius: 24px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
  padding: 24px;
  max-width: 520px;
  margin: 20px auto;
  border: 1px solid #f0f0f0;
  transition: all 0.3s ease;
}

/* 连接成功时的样式 */
.control-panel.connected {
  border-color: #4caf50;
  box-shadow: 0 10px 30px rgba(76, 175, 80, 0.1);
}

/* 面板头部 */
.panel-header {
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 2px solid #f5f5f5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.header-left {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.panel-title {
  font-size: 20px;
  font-weight: 600;
  color: #1e293b;
  margin: 0;
  letter-spacing: 0.5px;
}

.panel-subtitle {
  font-size: 14px;
  color: #94a3b8;
  font-weight: 500;
}

/* 连接状态指示 */
.connection-status {
  font-size: 13px;
  color: #64748b;
  font-weight: 500;
}

.connection-status.online {
  color: #4caf50;
}

.badge {
  font-size: 12px;
  font-weight: 600;
  padding: 4px 8px;
  border-radius: 30px;
  background: #f1f5f9;
  color: #64748b;
  transition: all 0.3s ease;
}

.badge.online {
  background: #4caf50;
  color: white;
}

/* 控制项容器 */
.control-items {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 24px;
}

/* 单个控制项 */
.control-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  background: #f8fafc;
  border-radius: 18px;
  border: 2px solid transparent;
  transition: all 0.2s ease;
  cursor: pointer;
}

.control-item:hover {
  background: #f1f5f9;
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.05);
}

.control-item.item-active {
  background: #f0f9ff;
  border-color: #3b82f6;
}

/* 左侧信息区域 */
.item-info {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  flex-wrap: wrap;
}

.item-icon {
  font-size: 24px;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.1));
}

.item-label {
  font-size: 16px;
  font-weight: 600;
  color: #334155;
  min-width: 100px;
}

/* 状态标签 */
.item-status {
  font-size: 13px;
  padding: 4px 10px;
  border-radius: 30px;
  font-weight: 500;
  background: white;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.02);
  transition: all 0.2s ease;
}

.status-on {
  color: #059669;
  background: #ecfdf5;
}

.status-off {
  color: #64748b;
  background: #f1f5f9;
}

/* 复选框容器 */
.checkbox-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 4px;
}

/* 自定义复选框 */
.checkbox {
  width: 28px;
  height: 28px;
  border: 2px solid #cbd5e1;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  background: white;
}

.checkbox:hover {
  border-color: #3b82f6;
  transform: scale(1.05);
}

.checkbox-checked {
  background: #3b82f6;
  border-color: #3b82f6;
}

.checkmark {
  color: white;
  font-size: 18px;
  font-weight: bold;
  line-height: 1;
  animation: checkmarkAppear 0.2s ease;
}

@keyframes checkmarkAppear {
  0% {
    opacity: 0;
    transform: scale(0.5);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}

/* 底部摘要 */
.panel-footer {
  /* 已去除底部摘要，无样式 */
  display: none;
}

/* 网格布局的状态摘要 */
.summary-grid {
  display: none;
}

.summary-item {
  display: none;
}

.summary-label {
  display: none;
}

.summary-value {
  display: none;
}

.summary-value.active {
  display: none;
}

/* 总计状态 */
.summary-total {
  display: none;
}

/* 响应式适配 */
@media (max-width: 600px) {
  .control-panel {
    margin: 10px;
    padding: 18px;
    max-width: 100%;
  }

  .panel-title {
    font-size: 18px;
  }

  .panel-subtitle {
    font-size: 12px;
  }

  .item-label {
    min-width: 80px;
    font-size: 15px;
  }

  .item-icon {
    font-size: 20px;
  }

  .item-status {
    font-size: 12px;
    padding: 3px 8px;
  }

  .checkbox {
    width: 24px;
    height: 24px;
  }

  /* 已移除底部摘要相关响应式样式 */
}

@media (max-width: 480px) {
  /* 已移除底部摘要相关响应式样式 */
  .item-label {
    min-width: 70px;
  }
}

@media (max-width: 360px) {
  .item-info {
    gap: 6px;
  }
  
  .item-label {
    min-width: 60px;
    font-size: 14px;
  }
  
  /* 移除底部摘要相关响应式样式 */
}
</style>