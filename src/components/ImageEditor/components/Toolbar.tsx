import React from 'react';

interface ToolbarProps {
  theme: string;
  historyIndex: number;
  historyLength: number;
  onUndo: () => void;
  onRedo: () => void;
  onRotateLeft: () => void;
  onFlipHorizontal: () => void;
  onToggleTheme: () => void;
  onExport: () => void;
}

const Toolbar: React.FC<ToolbarProps> = ({
  theme,
  historyIndex,
  historyLength,
  onUndo,
  onRedo,
  onRotateLeft,
  onFlipHorizontal,
  onToggleTheme,
  onExport
}) => {
  return (
    <div className="top-toolbar">
      <button
        className="toolbar-btn"
        onClick={onUndo}
        disabled={historyIndex <= 0}
        title="上一步 (撤销)"
      >
        <div className="toolbar-btn-icon">↶</div>
        <div className="toolbar-btn-text">上一步</div>
      </button>

      <button
        className="toolbar-btn"
        onClick={onRedo}
        disabled={historyIndex >= historyLength - 1}
        title="下一步 (重做)"
      >
        <div className="toolbar-btn-icon">↷</div>
        <div className="toolbar-btn-text">下一步</div>
      </button>

      <div className="toolbar-separator"></div>

      <button className="toolbar-btn" onClick={onRotateLeft} title="向左旋转">
        <div className="toolbar-btn-icon">🔄</div>
        <div className="toolbar-btn-text">旋转</div>
      </button>

      <button className="toolbar-btn" onClick={onFlipHorizontal} title="水平翻转">
        <div className="toolbar-btn-icon">↔️</div>
        <div className="toolbar-btn-text">翻转</div>
      </button>

      <div className="toolbar-separator"></div>

      {/* Done button */}
      <div className="done-button" onClick={onExport}>
        <div>☀️</div>
        完成
      </div>
      <div className="toolbar-separator"></div>

      <button
        className="toolbar-btn theme-btn"
        onClick={onToggleTheme}
        title={`切换到${theme === 'light' ? '深色' : '浅色'}主题`}
      >
        <div className="toolbar-btn-icon">{theme === 'light' ? '🌙' : '☀️'}</div>
        <div className="toolbar-btn-text">主题</div>
      </button>
    </div>
  );
};

export default Toolbar;