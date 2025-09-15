import React from 'react';
import { DrawingPath } from '../index';

interface DrawPanelProps {
  drawConfig: {
    color: string;
    width: number;
    brushType: 'brush' | 'pencil' | 'marker' | 'eraser' | 'shape';
    shapeType: 'line' | 'curve' | 'circle' | 'rectangle' | 'rounded-rect';
  };
  drawOperation: 'draw' | 'select' | 'move' | 'scale';
  selectedDrawingId: string | null;
  drawingPaths: DrawingPath[];
  panelStates: { draw: boolean };
  panelPositions: { draw: { x: number; y: number } };
  draggingPanel: string | null;
  onSetDrawConfig: (config: Partial<DrawPanelProps['drawConfig']>) => void;
  onSetDrawOperation: (operation: DrawPanelProps['drawOperation']) => void;
  onUpdateDrawingColor: (drawingId: string, color: string) => void;
  onDeleteSelectedDrawing: () => void;
  onTogglePanel: (panelName: 'draw') => void;
  onPanelMouseDown: (e: React.MouseEvent, panelName: string) => void;
}

const DrawPanel: React.FC<DrawPanelProps> = ({
  drawConfig,
  drawOperation,
  selectedDrawingId,
  drawingPaths,
  panelStates,
  panelPositions,
  draggingPanel,
  onSetDrawConfig,
  onSetDrawOperation,
  onUpdateDrawingColor,
  onDeleteSelectedDrawing,
  onTogglePanel,
  onPanelMouseDown
}) => {
  return (
    <div
      className="draw-panel"
      style={{
        left: `${panelPositions.draw.x}px`,
        top: `${panelPositions.draw.y}px`
      }}
    >
      <div
        className="panel-header"
        onClick={() => onTogglePanel('draw')}
        onMouseDown={(e) => onPanelMouseDown(e, 'draw')}
        style={{ cursor: draggingPanel === 'draw' ? 'grabbing' : 'grab' }}
      >
        <h3>涂鸦绘画</h3>
        <button className="panel-toggle">
          {panelStates.draw ? '▼' : '▶'}
        </button>
      </div>
      {panelStates.draw && (
        <div className="draw-panel-content">
          <div className="draw-controls">
            <div className="draw-group">
              <label>操作模式</label>
              <select
                value={drawOperation}
                onChange={(e) => onSetDrawOperation(e.target.value as any)}
              >
                <option value="draw">绘制模式</option>
                <option value="select">选择模式</option>
                <option value="move">移动模式</option>
                <option value="scale">缩放模式</option>
              </select>
            </div>

            {drawOperation === 'draw' && (
              <>
                <div className="draw-group">
                  <label>绘制工具</label>
                  <select
                    value={drawConfig.brushType}
                    onChange={(e) => onSetDrawConfig({ brushType: e.target.value as any })}
                  >
                    <option value="brush">自由绘制</option>
                    <option value="pencil">铅笔</option>
                    <option value="marker">马克笔</option>
                    <option value="eraser">橡皮擦</option>
                    <option value="shape">形状绘制</option>
                  </select>
                </div>

                {drawConfig.brushType === 'shape' && (
                  <div className="draw-group">
                    <label>形状类型</label>
                    <select
                      value={drawConfig.shapeType}
                      onChange={(e) => onSetDrawConfig({ shapeType: e.target.value as any })}
                    >
                      <option value="line">直线</option>
                      <option value="curve">曲线</option>
                      <option value="circle">圆形</option>
                      <option value="rectangle">矩形</option>
                      <option value="rounded-rect">圆角矩形</option>
                    </select>
                  </div>
                )}
              </>
            )}
            <div className="draw-group">
              <label>画笔大小</label>
              <input
                type="range"
                min="1"
                max="50"
                value={drawConfig.width}
                onChange={(e) => onSetDrawConfig({ width: parseInt(e.target.value) })}
              />
              <span>{drawConfig.width}px</span>
            </div>
            <div className="draw-group">
              <label>画笔颜色</label>
              <input
                type="color"
                value={drawConfig.color}
                onChange={(e) => onSetDrawConfig({ color: e.target.value })}
              />
            </div>

            {selectedDrawingId && (
              <>
                <div className="draw-group">
                  <label>修改颜色</label>
                  <input
                    type="color"
                    value={drawingPaths.find(p => p.id === selectedDrawingId)?.color || drawConfig.color}
                    onChange={(e) => onUpdateDrawingColor(selectedDrawingId, e.target.value)}
                  />
                </div>
                <div className="draw-group">
                  <button
                    onClick={() => onDeleteSelectedDrawing()}
                    style={{
                      padding: '8px 16px',
                      backgroundColor: '#dc3545',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      width: '100%'
                    }}
                  >
                    删除选中涂鸦
                  </button>
                </div>
              </>
            )}
          </div>
          <p className="tip">按住鼠标在画布上绘画</p>
        </div>
      )}
    </div>
  );
};

export default DrawPanel;