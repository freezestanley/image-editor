import React from 'react';

interface SidebarProps {
  tool: 'crop' | 'finetune' | 'filter' | 'text' | 'draw' | 'sticker' | 'fill' | 'redact';
  onSetTool: (tool: 'crop' | 'finetune' | 'filter' | 'text' | 'draw' | 'sticker' | 'fill' | 'redact') => void;
  onToggleCropMode: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ tool, onSetTool, onToggleCropMode }) => {
  const tools: { id: 'crop' | 'finetune' | 'filter' | 'text' | 'draw' | 'sticker' | 'fill' | 'redact'; icon: string; label: string; action?: () => void }[] = [
    { id: 'crop', icon: '✂️', label: '裁剪', action: onToggleCropMode },
    { id: 'finetune', icon: '🎛️', label: '微调' },
    { id: 'filter', icon: '🎨', label: '滤镜' },
    { id: 'text', icon: '📝', label: '文字' },
    { id: 'draw', icon: '🖊️', label: '涂鸦' },
    { id: 'sticker', icon: '😊', label: '贴纸' },
    { id: 'fill', icon: '🪣', label: '填充' },
    { id: 'redact', icon: '⬛', label: '遮盖' }
  ];

  return (
    <div className="left-sidebar">
      {tools.map(({ id, icon, label, action }) => (
        <div
          key={id}
          className={`sidebar-tool ${tool === id ? 'active' : ''}`}
          onClick={() => {
            onSetTool(id);
            if (action) action();
          }}
        >
          <div className="sidebar-tool-icon">{icon}</div>
          <div className="sidebar-tool-text">{label}</div>
        </div>
      ))}
    </div>
  );
};

export default Sidebar;