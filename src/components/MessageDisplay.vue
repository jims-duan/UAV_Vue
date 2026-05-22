<template>
  <!-- JSON显示组件 - 自动连接服务器并显示接收的JSON数据 -->
  <div class="json-display" :class="{ connected: isConnected }">
    <div class="header">
      <span>连接状态: {{ isConnected ? '已连接' : '未连接' }}</span>
      <span class="badge" :class="{ online: isConnected }">{{ isConnected ? '在线' : '连接中...' }}</span>
    </div>
    <!-- 显示接收到的JSON数据 -->
    <pre class="json-content">{{ isConnected ? JSON.stringify(jsonData, null, 2) : '等待连接...' }}</pre>
  </div>
</template>

<script>
export default {
  name: 'MessageDisplay',
  
  data() {
    return {
      // 存储接收到的JSON数据
      jsonData: {},
      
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
      reconnectTimer: null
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
    async startAutoConnect() {
      for (let ip of this.autoConnectAttempts) {
        if (await this.testAndConnect(ip)) return
        await new Promise(resolve => setTimeout(resolve, 5))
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
          // 直接存储解析后的JSON对象
          this.jsonData = JSON.parse(event.data)
        } catch (error) {
          console.error('解析数据失败:', error)
          this.jsonData = { error: '数据格式错误', raw: event.data }
        }
      }
      
      this.eventSource.onerror = (error) => {
        console.log('SSE连接错误:', error)
        
        // 更新连接状态
        this.isConnected = false
        
        // 检查EventSource的readyState
        // 0 = CONNECTING, 1 = OPEN, 2 = CLOSED
        if (this.eventSource.readyState === EventSource.CLOSED) {
          console.log('连接已关闭，尝试重连...')
          this.handleReconnection()
        } else if (this.eventSource.readyState === EventSource.CONNECTING) {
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
    }
  }
}
</script>

<style scoped>
.json-display {
  font-family: monospace;
  padding: 20px;
  border: 1px solid #ccc;
  border-radius: 4px;
  background-color: #f5f5f5;
  max-width: 600px;
  margin: 20px auto;
}

.json-display.connected {
  border-color: #4caf50;
  background-color: #fff;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
  padding-bottom: 10px;
  border-bottom: 1px solid #ddd;
  font-size: 14px;
}

.badge {
  padding: 4px 8px;
  border-radius: 4px;
  background-color: #f0f0f0;
  color: #666;
  font-size: 12px;
  transition: all 0.3s ease;
}

.badge.online {
  background-color: #4caf50;
  color: white;
}

.json-content {
  margin: 0;
  padding: 15px;
  background-color: #fafafa;
  border: 1px solid #eee;
  border-radius: 4px;
  font-size: 14px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-wrap: break-word;
  min-height: 100px;
  max-height: 400px;
  overflow-y: auto;
}

.json-display.connected .json-content {
  background-color: #fff;
  border-color: #ddd;
}
</style>