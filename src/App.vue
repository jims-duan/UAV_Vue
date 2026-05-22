<template>
  <div class="multi-module-container">
    <!-- 选项卡导航 -->
    <div class="tabs-header">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        @click="switchTab(tab.id)"
        class="tab-button"
        :class="{ 'is-active': currentTab === tab.id }"
      >
        <span class="tab-icon">{{ tab.icon }}</span>
        <span class="tab-label">{{ tab.name }}</span>
        <span v-if="currentTab === tab.id" class="active-indicator"></span>
      </button>
    </div>

    <!-- 使用v-if强制重新渲染 -->
    <transition mode="out-in" name="fade-slide">
      <div :key="currentTab + '-wrapper'">
        <component 
          v-if="showComponent" 
          :is="currentTabComponent" 
          class="tab-panel"
        ></component>
      </div>
    </transition>
  </div>
</template>

<script>
import MessageDisplay from './components/MessageDisplay.vue'
import PeripheralConsole from './components/PeripheralConsole.vue'

export default {
  name: 'MultiModuleDisplay',
  components: {
    MessageDisplay,
    PeripheralConsole
  },
  data() {
    return {
      currentTab: 'MessageDisplay',
      showComponent: true,
      tabs: [
        { id: 'MessageDisplay', name: '信息显示', icon: '📊' },
        { id: 'PeripheralConsole', name: 'ROS外设控制中心', icon: '🚁' }
      ]
    }
  },
  computed: {
    currentTabComponent() {
      return this.currentTab
    }
  },
  methods: {
    switchTab(tabId) {
      if (this.currentTab === tabId) return
      
      // 先隐藏组件
      this.showComponent = false
      this.currentTab = tabId
      
      // 下一帧再显示，强制重新渲染
      this.$nextTick(() => {
        this.showComponent = true
      })
    }
  }
}
</script>

<style scoped>
/* 容器样式 */
.multi-module-container {
  max-width: 1200px;
  margin: 0 0;
  padding: 0rem;
  font-family: 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
}

/* 选项卡头部 - 类似现代Web应用的下划线式选项卡 */
.tabs-header {
  display: flex;
  gap: 0.5rem;
  border-bottom: 2px solid #e9ecef;
  padding-bottom: 2px;
  margin-bottom: 0rem;
  flex-wrap: wrap;
}

/* 选项卡按钮 - 简约风格 */
.tab-button {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  background: transparent;
  border: none;
  padding: 0.75rem 1.25rem;
  font-size: 1rem;
  font-weight: 500;
  color: #6c757d;
  border-radius: 8px 8px 0 0;
  cursor: pointer;
  transition: all 0.2s ease;
  position: relative;
  overflow: hidden;
}

/* 按钮悬停效果 */
.tab-button:hover {
  color: #495057;
  background-color: rgba(0, 0, 0, 0.02);
}

/* 激活状态 */
.tab-button.is-active {
  color: #0d6efd;
  font-weight: 600;
}

/* 图标样式 - 轻微放大效果 */
.tab-icon {
  font-size: 1.2rem;
  transition: transform 0.2s;
}

.tab-button:hover .tab-icon {
  transform: scale(1.1);
}

/* 激活指示器 - 滑动下划线 */
.active-indicator {
  position: absolute;
  bottom: -2px;
  left: 0;
  right: 0;
  height: 3px;
  background: #0d6efd;
  border-radius: 3px 3px 0 0;
  animation: slideIn 0.2s ease;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(5px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 内容面板卡片样式 */
.tab-panel {
  background: white;
  border-radius: 0px;
  box-shadow: 0 8px 00px rgba(0, 0, 0, 0.05);
  padding: 0rem;
  min-height: 400px;
  border: 1px solid #f1f3f5;
}

/* 过渡动画：淡入+轻微滑动 */
.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: all 0.25s ease;
}

.fade-slide-enter-from {
  opacity: 0;
  transform: translateY(10px);
}

.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

/* 确保切换时新旧组件不重叠 */
.fade-slide-leave-active {
  position: absolute;
  width: 100%;
}

/* 响应式调整 */
@media (max-width: 640px) {
  .tabs-header {
    gap: 0.25rem;
  }
  
  .tab-button {
    padding: 0.5rem 0.75rem;
    font-size: 0.9rem;
  }
  
  .tab-icon {
    font-size: 1rem;
  }
  
  .tab-panel {
    padding: 1rem;
  }
}
</style>