import React from 'react';
import { TextElement } from '../index';

interface TextPanelProps {
  editingText: TextElement | null;
  textConfig: {
    fontSize: number;
    fontFamily: string;
    color: string;
    bold: boolean;
    italic: boolean;
    underline: boolean;
    stroke: {
      enabled: boolean;
      color: string;
      width: number;
    };
    alignment: 'left' | 'center' | 'right';
    opacity: number;
  };
  panelStates: { text: boolean };
  panelPositions: { text: { x: number; y: number } };
  draggingPanel: string | null;
  onUpdateTextElement: (updatedText: TextElement) => void;
  onDeleteSelectedText: () => void;
  onSetTextConfig: (config: Partial<TextPanelProps['textConfig']>) => void;
  onTogglePanel: (panelName: 'text') => void;
  onPanelMouseDown: (e: React.MouseEvent, panelName: string) => void;
}

const TextPanel: React.FC<TextPanelProps> = ({
  editingText,
  textConfig,
  panelStates,
  panelPositions,
  draggingPanel,
  onUpdateTextElement,
  onDeleteSelectedText,
  onSetTextConfig,
  onTogglePanel,
  onPanelMouseDown
}) => {
  return (
    <div
      className="text-panel"
      style={{
        left: `${panelPositions.text.x}px`,
        top: `${panelPositions.text.y}px`
      }}
    >
      <div
        className="panel-header"
        onClick={() => onTogglePanel('text')}
        onMouseDown={(e) => onPanelMouseDown(e, 'text')}
        style={{ cursor: draggingPanel === 'text' ? 'grabbing' : 'grab' }}
      >
        <h3>文字编辑</h3>
        <button className="panel-toggle">
          {panelStates.text ? '▼' : '▶'}
        </button>
      </div>
      {panelStates.text && (
        <div className="text-panel-content">
          <div className="text-controls">
            {editingText ? (
              <>
                <div className="text-group">
                  <label>文字内容</label>
                  <textarea
                    value={editingText.text}
                    onChange={(e) => onUpdateTextElement({ ...editingText, text: e.target.value })}
                    placeholder="输入文字内容..."
                    rows={3}
                    style={{
                      width: '100%',
                      padding: '8px',
                      borderRadius: '4px',
                      border: '1px solid #555',
                      backgroundColor: '#3a3a3c',
                      color: '#ffffff',
                      resize: 'vertical',
                      marginBottom: '15px'
                    }}
                  />
                </div>
                <div className="text-group">
                  <label>字体大小</label>
                  <input
                    type="range"
                    min="12"
                    max="72"
                    value={editingText.fontSize}
                    onChange={(e) => onUpdateTextElement({ ...editingText, fontSize: parseInt(e.target.value) })}
                  />
                  <span>{editingText.fontSize}px</span>
                </div>
                <div className="text-group">
                  <label>文字颜色</label>
                  <input
                    type="color"
                    value={editingText.color}
                    onChange={(e) => onUpdateTextElement({ ...editingText, color: e.target.value })}
                  />
                </div>
                <div className="text-group">
                  <label>字体</label>
                  <select
                    value={editingText.fontFamily}
                    onChange={(e) => onUpdateTextElement({ ...editingText, fontFamily: e.target.value })}
                  >
                    <option value="Arial">Arial</option>
                    <option value="Microsoft YaHei">微软雅黑</option>
                    <option value="SimHei">黑体</option>
                    <option value="Times New Roman">Times New Roman</option>
                    <option value="Helvetica">Helvetica</option>
                    <option value="Georgia">Georgia</option>
                    <option value="Verdana">Verdana</option>
                  </select>
                </div>
                <div className="text-group">
                  <label>对齐方式</label>
                  <select
                    value={editingText.alignment}
                    onChange={(e) => onUpdateTextElement({ ...editingText, alignment: e.target.value as any })}
                  >
                    <option value="left">左对齐</option>
                    <option value="center">居中对齐</option>
                    <option value="right">右对齐</option>
                  </select>
                </div>
                <div className="text-group">
                  <label>透明度</label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={editingText.opacity}
                    onChange={(e) => onUpdateTextElement({ ...editingText, opacity: parseInt(e.target.value) })}
                  />
                  <span>{editingText.opacity}%</span>
                </div>
                <div className="text-group checkbox-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={editingText.bold}
                      onChange={(e) => onUpdateTextElement({ ...editingText, bold: e.target.checked })}
                    />
                    粗体
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={editingText.italic}
                      onChange={(e) => onUpdateTextElement({ ...editingText, italic: e.target.checked })}
                    />
                    斜体
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={editingText.underline}
                      onChange={(e) => onUpdateTextElement({ ...editingText, underline: e.target.checked })}
                    />
                    下划线
                  </label>
                </div>
                <div className="text-group checkbox-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={editingText.stroke.enabled}
                      onChange={(e) => onUpdateTextElement({
                        ...editingText,
                        stroke: { ...editingText.stroke, enabled: e.target.checked }
                      })}
                    />
                    描边效果
                  </label>
                  {editingText.stroke.enabled && (
                    <>
                      <div className="text-group">
                        <label>描边颜色</label>
                        <input
                          type="color"
                          value={editingText.stroke.color}
                          onChange={(e) => onUpdateTextElement({
                            ...editingText,
                            stroke: { ...editingText.stroke, color: e.target.value }
                          })}
                        />
                      </div>
                      <div className="text-group">
                        <label>描边宽度</label>
                        <input
                          type="range"
                          min="1"
                          max="10"
                          value={editingText.stroke.width}
                          onChange={(e) => onUpdateTextElement({
                            ...editingText,
                            stroke: { ...editingText.stroke, width: parseInt(e.target.value) }
                          })}
                        />
                        <span>{editingText.stroke.width}px</span>
                      </div>
                    </>
                  )}
                </div>
                <div className="text-group">
                  <button
                    onClick={onDeleteSelectedText}
                    style={{
                      width: '100%',
                      padding: '8px 16px',
                      backgroundColor: '#dc3545',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      marginTop: '10px'
                    }}
                  >
                    删除文字
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="text-group">
                  <label>字体大小</label>
                  <input
                    type="range"
                    min="12"
                    max="72"
                    value={textConfig.fontSize}
                    onChange={(e) => onSetTextConfig({ fontSize: parseInt(e.target.value) })}
                  />
                  <span>{textConfig.fontSize}px</span>
                </div>
                <div className="text-group">
                  <label>文字颜色</label>
                  <input
                    type="color"
                    value={textConfig.color}
                    onChange={(e) => onSetTextConfig({ color: e.target.value })}
                  />
                </div>
                <div className="text-group">
                  <label>字体</label>
                  <select
                    value={textConfig.fontFamily}
                    onChange={(e) => onSetTextConfig({ fontFamily: e.target.value })}
                  >
                    <option value="Arial">Arial</option>
                    <option value="Microsoft YaHei">微软雅黑</option>
                    <option value="SimHei">黑体</option>
                    <option value="Times New Roman">Times New Roman</option>
                  </select>
                </div>
                <div className="text-group checkbox-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={textConfig.bold}
                      onChange={(e) => onSetTextConfig({ bold: e.target.checked })}
                    />
                    粗体
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={textConfig.italic}
                      onChange={(e) => onSetTextConfig({ italic: e.target.checked })}
                    />
                    斜体
                  </label>
                </div>
                <p className="tip">点击画布上的任意位置插入文字</p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default TextPanel;