<template>
  <!-- 外设指挥中心 - 雷达、建图、无人机服务、Foxglove 控制面板 -->
  <div class="control-panel" :class="{ connected: isConnected }">
    <div class="panel-header">
      <div class="header-left">
        <h3 class="panel-title">⚙️ 外设控制中心</h3>
        <span class="panel-subtitle">雷达 · 建图 · 无人机服务 · Foxglove</span>
      </div>
      <div class="header-right">
        <span class="connection-status" :class="{ online: isConnected }">
          {{ isConnected ? '已连接' : '未连接' }}
        </span>
        <span class="badge" :class="{ online: isConnected }">
          {{ isConnected ? '在线' : '连接中...' }}
        </span>
        <button @click="manualRefresh" class="refresh-btn" :disabled="!isConnected">
          🔄 刷新
        </button>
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
        <div class="checkbox-wrapper" @click="toggleDevice('lidar')">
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
        <div class="checkbox-wrapper" @click="toggleDevice('mapping')">
          <div class="checkbox" :class="{ 'checkbox-checked': mappingEnabled }">
            <span class="checkmark" v-if="mappingEnabled">✓</span>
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
        <div class="checkbox-wrapper" @click="toggleDevice('mavros')">
          <div class="checkbox" :class="{ 'checkbox-checked': mavrosEnabled }">
            <span class="checkmark" v-if="mavrosEnabled">✓</span>
          </div>
        </div>
      </div>

      <!-- uav_fuel.service 控制项 -->
      <div class="control-item" :class="{ 'item-active': odomConverterEnabled }">
        <div class="item-info">
          <span class="item-icon">🔄</span>
          <span class="item-label">uav_fuel</span>
          <span class="item-status" :class="{ 'status-on': odomConverterEnabled, 'status-off': !odomConverterEnabled }">
            {{ odomConverterEnabled ? '已开启' : '已关闭' }}
          </span>
        </div>
        <div class="checkbox-wrapper" @click="toggleDevice('fuel')">
          <div class="checkbox" :class="{ 'checkbox-checked': odomConverterEnabled }">
            <span class="checkmark" v-if="odomConverterEnabled">✓</span>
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
        <div class="checkbox-wrapper" @click="toggleDevice('foxglove')">
          <div class="checkbox" :class="{ 'checkbox-checked': foxgloveEnabled }">
            <span class="checkmark" v-if="foxgloveEnabled">✓</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'PeripheralConsole',
  
  data() {
    return {
      // 设备状态
      lidarEnabled: false,
      mappingEnabled: false,
      mavrosEnabled: false,
      odomConverterEnabled: false,
      foxgloveEnabled: false,
      
      // 连接状态
      isConnected: false,
      eventSource: null,
      serverPort: '3000',
      currentIp: null,
      
      autoConnectAttempts: [
        'localhost',
        '127.0.0.1',
        window.location.hostname,
      ],
      
      // 控制标志
      isReconnecting: false,
      reconnectTimer: null,
      sending: false,
      isRemoteUpdate: false,      // 标记是否来自服务器推送
      initialSyncDone: false,      // 初始同步是否完成
      togglePending: false         // 防抖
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
    // ========== 用户点击切换设备 ==========
    async toggleDevice(device) {
      if (this.togglePending) {
        console.log('操作进行中，请稍后...')
        return
      }
      
      if (!this.isConnected) {
        console.error('未连接到服务器')
        this.$emit('error', '未连接到服务器')
        return
      }
      
      if (!this.initialSyncDone) {
        console.log('正在同步状态，请稍后再试')
        return
      }
      
      this.togglePending = true
      
      // 获取当前状态
      let currentStatus = false
      switch(device) {
        case 'lidar': currentStatus = this.lidarEnabled; break
        case 'mapping': currentStatus = this.mappingEnabled; break
        case 'mavros': currentStatus = this.mavrosEnabled; break
        case 'fuel': currentStatus = this.odomConverterEnabled; break
        case 'foxglove': currentStatus = this.foxgloveEnabled; break
        default: this.togglePending = false; return
      }
      
      const newStatus = !currentStatus
      console.log(`用户切换 ${device}: ${currentStatus} -> ${newStatus}`)
      
      // 发送指令到后端
      const success = await this.sendDeviceStatus(device, newStatus)
      
      if (!success) {
        console.error(`切换 ${device} 失败`)
        this.$emit('error', `切换失败`)
      }
      
      this.togglePending = false
    },
    
    // 发送设备状态到后端
    async sendDeviceStatus(device, status) {
      if (this.sending || !this.currentIp) return false
      
      this.sending = true
      
      try {
        const response = await fetch(`http://${this.currentIp}:${this.serverPort}/api/device-status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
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
        console.log(`发送成功:`, data)
        return true
        
      } catch (error) {
        console.error(`发送失败:`, error)
        return false
      } finally {
        this.sending = false
      }
    },
    
    // ========== 接收后端推送，更新UI ==========
    updateUIFromServer(status) {
      if (!status || typeof status !== 'object') return
      
      console.log('📡 收到服务器推送，更新UI:', status)
      
      this.isRemoteUpdate = true
      
      let changed = false
      if (status.lidar !== undefined && this.lidarEnabled !== status.lidar) {
        this.lidarEnabled = status.lidar
        changed = true
        console.log(`  激光雷达: ${status.lidar ? '开启' : '关闭'}`)
      }
      if (status.mapping !== undefined && this.mappingEnabled !== status.mapping) {
        this.mappingEnabled = status.mapping
        changed = true
        console.log(`  建图功能: ${status.mapping ? '开启' : '关闭'}`)
      }
      if (status.mavros !== undefined && this.mavrosEnabled !== status.mavros) {
        this.mavrosEnabled = status.mavros
        changed = true
        console.log(`  uav_mavros: ${status.mavros ? '开启' : '关闭'}`)
      }
      if (status.fuel !== undefined && this.odomConverterEnabled !== status.fuel) {
        this.odomConverterEnabled = status.fuel
        changed = true
        console.log(`  uav_fuel: ${status.fuel ? '开启' : '关闭'}`)
      }
      if (status.foxglove !== undefined && this.foxgloveEnabled !== status.foxglove) {
        this.foxgloveEnabled = status.foxglove
        changed = true
        console.log(`  Foxglove: ${status.foxglove ? '开启' : '关闭'}`)
      }
      
      if (changed) {
        this.emitAllStatus()
      }
      
      this.isRemoteUpdate = false
    },
    
    emitAllStatus() {
      this.$emit('all-status-change', {
        lidar: this.lidarEnabled,
        mapping: this.mappingEnabled,
        mavros: this.mavrosEnabled,
        fuel: this.odomConverterEnabled,
        foxglove: this.foxgloveEnabled
      })
    },
    
    // ========== 手动刷新（从后端获取最新状态） ==========
    async manualRefresh() {
      if (!this.currentIp) return
      
      console.log('🔄 手动刷新状态...')
      await this.requestCurrentStatus()
      this.$emit('info', '状态已刷新')
    },
    
    async requestCurrentStatus() {
      if (!this.currentIp) return
      
      try {
        const response = await fetch(`http://${this.currentIp}:${this.serverPort}/api/device-status`, {
          signal: AbortSignal.timeout(5000)
        })
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }
        
        const status = await response.json()
        console.log('获取到后端状态:', status)
        
        this.updateUIFromServer(status)
        this.initialSyncDone = true
        
      } catch (error) {
        console.error('获取状态失败:', error)
        setTimeout(() => {
          if (!this.initialSyncDone && this.isConnected) {
            this.requestCurrentStatus()
          }
        }, 3000)
      }
    },
    
    // ========== SSE 连接 ==========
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
      this.closeConnection()
      
      this.eventSource = new EventSource(`http://${ip}:${this.serverPort}/events`)
      
      this.eventSource.onopen = () => {
        console.log('✅ SSE连接已打开')
        this.isConnected = true
        this.isReconnecting = false
        // 连接成功后立即获取当前状态
        this.requestCurrentStatus()
      }
      
      // ========== 关键：接收服务器推送的消息 ==========
      this.eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          console.log('📨 收到SSE消息:', data)
          
          // 处理服务状态推送（后端每秒推送一次）
          if (data.type === 'service-status' && data.status) {
            // 自动更新UI
            this.updateUIFromServer(data.status)
          }
          // 处理单个设备状态更新
          else if (data.type === 'device-status' && data.device !== undefined) {
            this.updateUIFromServer({ [data.device]: data.status })
          }
          // 处理批量状态更新
          else if (data.type === 'all-device-status' && data.status) {
            this.updateUIFromServer(data.status)
          }
        } catch (error) {
          console.error('解析SSE消息失败:', error)
        }
      }
      
      this.eventSource.onerror = (error) => {
        console.log('❌ SSE连接错误:', error)
        this.isConnected = false
        this.initialSyncDone = false
        
        if (this.eventSource && this.eventSource.readyState === EventSource.CLOSED) {
          console.log('连接已关闭，尝试重连...')
          this.handleReconnection()
        }
      }
    },
    
    handleReconnection() {
      if (this.isReconnecting) return
      this.isReconnecting = true
      this.closeConnection()
      
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer)
      }
      
      this.reconnectTimer = setTimeout(() => {
        console.log('尝试重新连接...')
        if (this.currentIp) {
          this.testAndConnect(this.currentIp).then(success => {
            if (!success) this.startAutoConnect()
          })
        } else {
          this.startAutoConnect()
        }
        this.isReconnecting = false
      }, 3000)
    },
    
    closeConnection() {
      if (this.eventSource) {
        this.eventSource.onopen = null
        this.eventSource.onmessage = null
        this.eventSource.onerror = null
        this.eventSource.close()
        this.eventSource = null
      }
    }
  }
}
</script>

<style scoped>
/* 保持原有样式不变 */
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

.control-panel.connected {
  border-color: #4caf50;
  box-shadow: 0 10px 30px rgba(76, 175, 80, 0.1);
}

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

.refresh-btn {
  font-size: 12px;
  padding: 4px 12px;
  border-radius: 30px;
  border: 1px solid #cbd5e1;
  background: white;
  color: #64748b;
  cursor: pointer;
  transition: all 0.2s ease;
}

.refresh-btn:hover:not(:disabled) {
  background: #f1f5f9;
  border-color: #3b82f6;
  color: #3b82f6;
}

.refresh-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.control-items {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 24px;
}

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

.checkbox-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 4px;
}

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

@media (max-width: 600px) {
  .control-panel {
    margin: 10px;
    padding: 18px;
    max-width: 100%;
  }
  .item-label {
    min-width: 80px;
    font-size: 15px;
  }
  .item-icon {
    font-size: 20px;
  }
  .checkbox {
    width: 24px;
    height: 24px;
  }
}
</style>