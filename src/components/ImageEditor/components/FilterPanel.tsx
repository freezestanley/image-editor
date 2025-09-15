import React from 'react';
import { Filter } from '../index';

interface FilterPanelProps {
  filter: Filter;
  panelStates: { filter: boolean };
  panelPositions: { filter: { x: number; y: number } };
  draggingPanel: string | null;
  onUpdateFilter: (key: keyof Filter, value: any) => void;
  onUpdateDropShadow: (subKey: keyof Filter['dropShadow'], value: any) => void;
  onUpdateVignette: (subKey: keyof Filter['vignette'], value: any) => void;
  onTogglePanel: (panelName: 'filter') => void;
  onPanelMouseDown: (e: React.MouseEvent, panelName: string) => void;
  getFilterName: (key: keyof Filter) => string;
  getDropShadowName: (subKey: keyof Filter['dropShadow']) => string;
  getVignetteName: (subKey: keyof Filter['vignette']) => string;
}

const FilterPanel: React.FC<FilterPanelProps> = ({
  filter,
  panelStates,
  panelPositions,
  draggingPanel,
  onUpdateFilter,
  onUpdateDropShadow,
  onUpdateVignette,
  onTogglePanel,
  onPanelMouseDown,
  getFilterName,
  getDropShadowName,
  getVignetteName
}) => {
  return (
    <div
      className="filter-panel"
      style={{
        left: `${panelPositions.filter.x}px`,
        top: `${panelPositions.filter.y}px`
      }}
    >
      <div
        className="panel-header"
        onClick={() => onTogglePanel('filter')}
        onMouseDown={(e) => onPanelMouseDown(e, 'filter')}
        style={{ cursor: draggingPanel === 'filter' ? 'grabbing' : 'grab' }}
      >
        <h3>滤镜调整</h3>
        <button className="panel-toggle">
          {panelStates.filter ? '▼' : '▶'}
        </button>
      </div>
      {panelStates.filter && (
        <div className="filter-panel-content">
          <div className="filter-controls">
            <div className="filter-group">
              <label>亮度</label>
              <input
                type="range"
                min="0"
                max="200"
                value={filter.brightness}
                onChange={(e) => onUpdateFilter('brightness', parseInt(e.target.value))}
              />
              <span>{filter.brightness}%</span>
            </div>
            <div className="filter-group">
              <label>对比度</label>
              <input
                type="range"
                min="0"
                max="200"
                value={filter.contrast}
                onChange={(e) => onUpdateFilter('contrast', parseInt(e.target.value))}
              />
              <span>{filter.contrast}%</span>
            </div>
            <div className="filter-group">
              <label>饱和度</label>
              <input
                type="range"
                min="0"
                max="200"
                value={filter.saturate}
                onChange={(e) => onUpdateFilter('saturate', parseInt(e.target.value))}
              />
              <span>{filter.saturate}%</span>
            </div>
            <div className="filter-group">
              <label>模糊</label>
              <input
                type="range"
                min="0"
                max="10"
                step="0.1"
                value={filter.blur}
                onChange={(e) => onUpdateFilter('blur', parseFloat(e.target.value))}
              />
              <span>{filter.blur.toFixed(1)}px</span>
            </div>
            <div className="filter-group">
              <label>暖色调</label>
              <input
                type="range"
                min="-50"
                max="50"
                value={filter.warmth}
                onChange={(e) => onUpdateFilter('warmth', parseInt(e.target.value))}
              />
              <span>{filter.warmth}</span>
            </div>
            <div className="filter-group">
              <label>冷色调</label>
              <input
                type="range"
                min="-50"
                max="50"
                value={filter.coolness}
                onChange={(e) => onUpdateFilter('coolness', parseInt(e.target.value))}
              />
              <span>{filter.coolness}</span>
            </div>
            <div className="filter-group">
              <label>复古效果</label>
              <input
                type="range"
                min="0"
                max="100"
                value={filter.vintage}
                onChange={(e) => onUpdateFilter('vintage', parseInt(e.target.value))}
              />
              <span>{filter.vintage}%</span>
            </div>
            <div className="filter-group">
              <label>鲜艳度</label>
              <input
                type="range"
                min="-100"
                max="100"
                value={filter.vibrance}
                onChange={(e) => onUpdateFilter('vibrance', parseInt(e.target.value))}
              />
              <span>{filter.vibrance}</span>
            </div>
            <div className="filter-group">
              <label>曝光度</label>
              <input
                type="range"
                min="-100"
                max="100"
                value={filter.exposure}
                onChange={(e) => onUpdateFilter('exposure', parseInt(e.target.value))}
              />
              <span>{filter.exposure}</span>
            </div>
            <div className="filter-group">
              <label>Gamma</label>
              <input
                type="range"
                min="0.5"
                max="2.5"
                step="0.1"
                value={filter.gamma}
                onChange={(e) => onUpdateFilter('gamma', parseFloat(e.target.value))}
              />
              <span>{filter.gamma.toFixed(1)}</span>
            </div>
            <div className="filter-group">
              <label>高光</label>
              <input
                type="range"
                min="-100"
                max="100"
                value={filter.highlights}
                onChange={(e) => onUpdateFilter('highlights', parseInt(e.target.value))}
              />
              <span>{filter.highlights}</span>
            </div>
            <div className="filter-group">
              <label>阴影</label>
              <input
                type="range"
                min="-100"
                max="100"
                value={filter.shadows}
                onChange={(e) => onUpdateFilter('shadows', parseInt(e.target.value))}
              />
              <span>{filter.shadows}</span>
            </div>
            <div className="filter-group">
              <label>色相旋转</label>
              <input
                type="range"
                min="-180"
                max="180"
                value={filter.hueRotate}
                onChange={(e) => onUpdateFilter('hueRotate', parseInt(e.target.value))}
              />
              <span>{filter.hueRotate}°</span>
            </div>
            <div className="filter-group">
              <label>褐色效果</label>
              <input
                type="range"
                min="0"
                max="100"
                value={filter.sepia}
                onChange={(e) => onUpdateFilter('sepia', parseInt(e.target.value))}
              />
              <span>{filter.sepia}%</span>
            </div>
            <div className="filter-group">
              <label>灰度</label>
              <input
                type="range"
                min="0"
                max="100"
                value={filter.grayscale}
                onChange={(e) => onUpdateFilter('grayscale', parseInt(e.target.value))}
              />
              <span>{filter.grayscale}%</span>
            </div>
            <div className="filter-group">
              <label>反色</label>
              <input
                type="range"
                min="0"
                max="100"
                value={filter.invert}
                onChange={(e) => onUpdateFilter('invert', parseInt(e.target.value))}
              />
              <span>{filter.invert}%</span>
            </div>
            <div className="filter-group">
              <label>透明度</label>
              <input
                type="range"
                min="0"
                max="100"
                value={filter.opacity}
                onChange={(e) => onUpdateFilter('opacity', parseInt(e.target.value))}
              />
              <span>{filter.opacity}%</span>
            </div>
            <div className="filter-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={filter.dropShadow.enabled}
                  onChange={(e) => onUpdateDropShadow('enabled', e.target.checked)}
                />
                阴影效果
              </label>
              {filter.dropShadow.enabled && (
                <>
                  <div className="filter-group">
                    <label>阴影X偏移</label>
                    <input
                      type="range"
                      min="-20"
                      max="20"
                      value={filter.dropShadow.offsetX}
                      onChange={(e) => onUpdateDropShadow('offsetX', parseInt(e.target.value))}
                    />
                    <span>{filter.dropShadow.offsetX}px</span>
                  </div>
                  <div className="filter-group">
                    <label>阴影Y偏移</label>
                    <input
                      type="range"
                      min="-20"
                      max="20"
                      value={filter.dropShadow.offsetY}
                      onChange={(e) => onUpdateDropShadow('offsetY', parseInt(e.target.value))}
                    />
                    <span>{filter.dropShadow.offsetY}px</span>
                  </div>
                  <div className="filter-group">
                    <label>阴影模糊</label>
                    <input
                      type="range"
                      min="0"
                      max="20"
                      value={filter.dropShadow.blur}
                      onChange={(e) => onUpdateDropShadow('blur', parseInt(e.target.value))}
                    />
                    <span>{filter.dropShadow.blur}px</span>
                  </div>
                  <div className="filter-group">
                    <label>阴影颜色</label>
                    <input
                      type="color"
                      value={filter.dropShadow.color}
                      onChange={(e) => onUpdateDropShadow('color', e.target.value)}
                    />
                  </div>
                </>
              )}
            </div>
            <div className="filter-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={filter.vignette.enabled}
                  onChange={(e) => onUpdateVignette('enabled', e.target.checked)}
                />
                晕影效果
              </label>
              {filter.vignette.enabled && (
                <>
                  <div className="filter-group">
                    <label>晕影强度</label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={filter.vignette.intensity}
                      onChange={(e) => onUpdateVignette('intensity', parseInt(e.target.value))}
                    />
                    <span>{filter.vignette.intensity}%</span>
                    </div>
                  <div className="filter-group">
                    <label>晕影大小</label>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={filter.vignette.size}
                      onChange={(e) => onUpdateVignette('size', parseInt(e.target.value))}
                    />
                    <span>{filter.vignette.size}%</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FilterPanel;