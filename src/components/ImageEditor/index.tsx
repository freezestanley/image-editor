import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import 'context-filter-polyfill';
import '../../theme.css';
import './style.css';

// Import components
import Sidebar from './components/Sidebar';
import Toolbar from './components/Toolbar';
import BottomToolbar from './components/BottomToolbar';
import Canvas from './components/Canvas';
import FilterPanel from './components/FilterPanel';
import TextPanel from './components/TextPanel';
import DrawPanel from './components/DrawPanel';
import CropPanel from './components/CropPanel';
import HistoryPanel from './components/HistoryPanel';

// Export interfaces for external use
export interface ImageEditorProps {
  imageSrc: string;
  width?: number;
  height?: number;
  onSave?: (imageData: string) => void;
  onFinish?: (imageData: string) => void;
  theme?: string;
  onThemeChange?: (theme: string) => void;
}

export interface Transform {
  scale: number;
  rotation: number;
  translateX: number;
  translateY: number;
  skewX: number;
  skewY: number;
}

export interface Filter {
  blur: number;
  brightness: number;
  contrast: number;
  saturate: number;
  sepia: number;
  grayscale: number;
  hueRotate: number;
  invert: number;
  opacity: number;
  dropShadow: {
    enabled: boolean;
    offsetX: number;
    offsetY: number;
    blur: number;
    color: string;
  };
  vintage: number;
  warmth: number;
  coolness: number;
  vibrance: number;
  exposure: number;
  gamma: number;
  highlights: number;
  shadows: number;
  vignette: {
    enabled: boolean;
    intensity: number;
    size: number;
  };
}

export interface TextElement {
  id: string;
  text: string;
  x: number;
  y: number;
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
}

export interface Layer {
  id: string;
  type: 'image' | 'text' | 'drawing';
  visible: boolean;
  locked: boolean;
  opacity: number;
  name: string;
  data: TextElement | DrawingPath | null;
  order: number;
}

export interface DrawingPath {
  id: string;
  points: Array<{ x: number; y: number }>;
  color: string;
  width: number;
  brushType: 'brush' | 'pencil' | 'marker' | 'eraser' | 'shape';
  shapeType?: 'line' | 'curve' | 'circle' | 'rectangle' | 'rounded-rect';
  startPoint?: { x: number; y: number };
  endPoint?: { x: number; y: number };
  selected?: boolean;
  transform?: {
    scale: number;
    rotation: number;
    translateX: number;
    translateY: number;
  };
}

export interface HistoryOperation {
  id: string;
  type: 'transform' | 'filter' | 'text' | 'draw' | 'crop' | 'initial';
  description: string;
  timestamp: Date;
  details?: any;
}

export interface HistoryState {
  imageData: string;
  transform: Transform;
  filter: Filter;
  textElements: TextElement[];
  drawingPaths: DrawingPath[];
  layers: Layer[];
  operation: HistoryOperation;
}

const ImageEditor: React.FC<ImageEditorProps> = ({
  imageSrc,
  width = 800,
  height = 600,
  onSave,
  onFinish,
  theme = 'light',
  onThemeChange
}) => {
  // Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const filterDebounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // State
  const [isLoaded, setIsLoaded] = useState(false);
  const [transform, setTransform] = useState<Transform>({
    scale: 1,
    rotation: 0,
    translateX: 0,
    translateY: 0,
    skewX: 0,
    skewY: 0
  });

  const [filter, setFilter] = useState<Filter>({
    blur: 0,
    brightness: 100,
    contrast: 100,
    saturate: 100,
    sepia: 0,
    grayscale: 0,
    hueRotate: 0,
    invert: 0,
    opacity: 100,
    dropShadow: {
      enabled: false,
      offsetX: 0,
      offsetY: 0,
      blur: 0,
      color: '#000000'
    },
    vintage: 0,
    warmth: 0,
    coolness: 0,
    vibrance: 0,
    exposure: 0,
    gamma: 1,
    highlights: 0,
    shadows: 0,
    vignette: {
      enabled: false,
      intensity: 0,
      size: 50
    }
  });

  const [textElements, setTextElements] = useState<TextElement[]>([]);
  const [drawingPaths, setDrawingPaths] = useState<DrawingPath[]>([]);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryState[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [pendingFilterChanges, setPendingFilterChanges] = useState<Map<string, { key: keyof Filter, value: any }>>(new Map());

  // Panel collapse states
  const [panelStates, setPanelStates] = useState({
    filter: true,
    text: true,
    draw: true,
    crop: true,
    history: true
  });

  const [tool, setTool] = useState<'crop' | 'finetune' | 'filter' | 'text' | 'draw' | 'sticker' | 'fill' | 'redact'>('crop');
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPath, setCurrentPath] = useState<DrawingPath | null>(null);
  const [cropMode, setCropMode] = useState(false);
  const [cropRect, setCropRect] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [isDraggingCrop, setIsDraggingCrop] = useState(false);
  const [isResizingCrop, setIsResizingCrop] = useState<string | null>(null);
  const [cropStartPos, setCropStartPos] = useState({ x: 0, y: 0 });
  const [initialCropRect, setInitialCropRect] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [cropAspectRatio, setCropAspectRatioState] = useState<string>('free');

  const [textConfig, setTextConfig] = useState({
    fontSize: 24,
    fontFamily: 'Arial',
    color: '#000000',
    bold: false,
    italic: false,
    underline: false,
    stroke: {
      enabled: false,
      color: '#000000',
      width: 1
    },
    alignment: 'left' as 'left' | 'center' | 'right',
    opacity: 100
  });

  const [drawConfig, setDrawConfig] = useState({
    color: '#000000',
    width: 5,
    brushType: 'brush' as 'brush' | 'pencil' | 'marker' | 'eraser' | 'shape',
    shapeType: 'line' as 'line' | 'curve' | 'circle' | 'rectangle' | 'rounded-rect'
  });

  const [editingText, setEditingText] = useState<TextElement | null>(null);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [originalPosition, setOriginalPosition] = useState({ x: 0, y: 0 });
  const [isDraggingText, setIsDraggingText] = useState(false);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [drawOperation, setDrawOperation] = useState<'draw' | 'select' | 'move' | 'scale'>('draw');
  const [mouseDownPos, setMouseDownPos] = useState<{ x: number; y: number } | null>(null);

  // Draggable panel states
  const [panelPositions, setPanelPositions] = useState({
    filter: { x: 20, y: 80 },
    text: { x: 20, y: 80 },
    draw: { x: 20, y: 80 },
    crop: { x: 20, y: 80 },
    history: { x: 20, y: 80 }
  });
  const [draggingPanel, setDraggingPanel] = useState<string | null>(null);
  const [panelDragStart, setPanelDragStart] = useState({ x: 0, y: 0 });

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Callbacks and handlers (keep the same logic from original)
  const saveToHistory = useCallback((operation: Omit<HistoryOperation, 'id' | 'timestamp'>) => {
    if (!canvasRef.current) return;

    const imageData = canvasRef.current.toDataURL();
    const newHistoryState: HistoryState = {
      imageData,
      transform: { ...transform },
      filter: { ...filter },
      textElements: [...textElements],
      drawingPaths: [...drawingPaths],
      layers: [...layers],
      operation: {
        id: Date.now().toString(),
        timestamp: new Date(),
        ...operation
      }
    };

    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newHistoryState);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, [transform, filter, textElements, drawingPaths, layers, history, historyIndex]);

  const undo = () => {
    if (historyIndex > 0) {
      const prevState = history[historyIndex - 1];
      setTransform(prevState.transform);
      setFilter(prevState.filter);
      setTextElements(prevState.textElements);
      setDrawingPaths(prevState.drawingPaths);
      setLayers(prevState.layers);
      setHistoryIndex(historyIndex - 1);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const nextState = history[historyIndex + 1];
      setTransform(nextState.transform);
      setFilter(nextState.filter);
      setTextElements(nextState.textElements);
      setDrawingPaths(nextState.drawingPaths);
      setLayers(nextState.layers);
      setHistoryIndex(historyIndex + 1);
    }
  };

  const getFilterName = (key: keyof Filter): string => {
    const filterNames: Record<keyof Filter, string> = {
      blur: '模糊',
      brightness: '亮度',
      contrast: '对比度',
      saturate: '饱和度',
      sepia: '褐色效果',
      grayscale: '灰度',
      hueRotate: '色相旋转',
      invert: '反色',
      opacity: '透明度',
      dropShadow: '阴影效果',
      vintage: '复古效果',
      warmth: '暖色调',
      coolness: '冷色调',
      vibrance: '鲜艳度',
      exposure: '曝光度',
      gamma: 'Gamma',
      highlights: '高光',
      shadows: '阴影',
      vignette: '晕影效果'
    };
    return filterNames[key] || key.toString();
  };

  const updateFilter = useCallback((key: keyof Filter, value: any) => {
    setFilter(prev => ({
      ...prev,
      [key]: value
    }));

    setPendingFilterChanges(prev => {
      const newMap = new Map(prev);
      newMap.set(key, { key, value });
      return newMap;
    });

    if (filterDebounceTimeoutRef.current) {
      clearTimeout(filterDebounceTimeoutRef.current);
    }

    filterDebounceTimeoutRef.current = setTimeout(() => {
      if (pendingFilterChanges.size > 0) {
        const changes = Array.from(pendingFilterChanges.values());
        const mainChange = changes[changes.length - 1];

        saveToHistory({
          type: 'filter',
          description: `调整${getFilterName(mainChange.key)}`,
          details: { changes: Array.from(pendingFilterChanges.values()) }
        });

        setPendingFilterChanges(new Map());
      }
    }, 500);
  }, [saveToHistory, pendingFilterChanges]);

  const updateDropShadow = useCallback((subKey: keyof Filter['dropShadow'], value: any) => {
    setFilter(prev => ({
      ...prev,
      dropShadow: { ...prev.dropShadow, [subKey]: value }
    }));

    saveToHistory({
      type: 'filter',
      description: `调整阴影${getDropShadowName(subKey)}`,
      details: { key: 'dropShadow', subKey, value }
    });
  }, [saveToHistory]);

  const updateVignette = useCallback((subKey: keyof Filter['vignette'], value: any) => {
    setFilter(prev => ({
      ...prev,
      vignette: { ...prev.vignette, [subKey]: value }
    }));

    saveToHistory({
      type: 'filter',
      description: `调整晕影${getVignetteName(subKey)}`,
      details: { key: 'vignette', subKey, value }
    });
  }, [saveToHistory]);

  const getDropShadowName = (subKey: keyof Filter['dropShadow']): string => {
    const names: Record<keyof Filter['dropShadow'], string> = {
      enabled: '启用状态',
      offsetX: 'X偏移',
      offsetY: 'Y偏移',
      blur: '模糊程度',
      color: '颜色'
    };
    return names[subKey] || subKey.toString();
  };

  const getVignetteName = (subKey: keyof Filter['vignette']): string => {
    const names: Record<keyof Filter['vignette'], string> = {
      enabled: '启用状态',
      intensity: '强度',
      size: '大小'
    };
    return names[subKey] || subKey.toString();
  };

  const applyFilters = useCallback((ctx: CanvasRenderingContext2D) => {
    const filters = [];

    if (filter.blur > 0) filters.push(`blur(${filter.blur}px)`);
    if (filter.brightness !== 100) filters.push(`brightness(${filter.brightness + filter.exposure * 20}%)`);
    if (filter.contrast !== 100) filters.push(`contrast(${filter.contrast}%)`);
    if (filter.saturate !== 100) filters.push(`saturate(${filter.saturate + filter.vibrance}%)`);
    if (filter.sepia > 0) filters.push(`sepia(${filter.sepia}%)`);
    if (filter.grayscale > 0) filters.push(`grayscale(${filter.grayscale}%)`);
    if (filter.hueRotate !== 0) filters.push(`hue-rotate(${filter.hueRotate + filter.warmth - filter.coolness}deg)`);
    if (filter.invert > 0) filters.push(`invert(${filter.invert}%)`);
    if (filter.opacity !== 100) filters.push(`opacity(${filter.opacity}%)`);

    if (filter.dropShadow.enabled) {
      filters.push(`drop-shadow(${filter.dropShadow.offsetX}px ${filter.dropShadow.offsetY}px ${filter.dropShadow.blur}px ${filter.dropShadow.color})`);
    }

    if (filter.vintage > 0) {
      const vintageAmount = filter.vintage / 100;
      filters.push(`sepia(${20 * vintageAmount}%)`);
      filters.push(`contrast(${90 + 10 * vintageAmount}%)`);
      filters.push(`brightness(${110 + 10 * vintageAmount}%)`);
      filters.push(`hue-rotate(${-10 * vintageAmount}deg)`);
    }

    ctx.filter = filters.length > 0 ? filters.join(' ') : 'none';
  }, [filter]);

  const applyAdvancedFilters = useCallback((ctx: CanvasRenderingContext2D, imageData: ImageData) => {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;

    if (filter.gamma !== 1) {
      const gammaCorrection = 1 / filter.gamma;
      for (let i = 0; i < data.length; i += 4) {
        data[i] = Math.pow(data[i] / 255, gammaCorrection) * 255;
        data[i + 1] = Math.pow(data[i + 1] / 255, gammaCorrection) * 255;
        data[i + 2] = Math.pow(data[i + 2] / 255, gammaCorrection) * 255;
      }
    }

    if (filter.highlights !== 0 || filter.shadows !== 0) {
      for (let i = 0; i < data.length; i += 4) {
        const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;

        if (brightness > 128 && filter.highlights !== 0) {
          const factor = 1 + (filter.highlights / 100) * ((brightness - 128) / 127);
          data[i] = Math.min(255, data[i] * factor);
          data[i + 1] = Math.min(255, data[i + 1] * factor);
          data[i + 2] = Math.min(255, data[i + 2] * factor);
        } else if (brightness <= 128 && filter.shadows !== 0) {
          const factor = 1 + (filter.shadows / 100) * (1 - brightness / 128);
          data[i] = Math.min(255, data[i] * factor);
          data[i + 1] = Math.min(255, data[i + 1] * factor);
          data[i + 2] = Math.min(255, data[i + 2] * factor);
        }
      }
    }

    if (filter.warmth !== 0 || filter.coolness !== 0) {
      for (let i = 0; i < data.length; i += 4) {
        if (filter.warmth > 0) {
          data[i] = Math.min(255, data[i] + filter.warmth * 2);
          data[i + 1] = Math.min(255, data[i + 1] + filter.warmth);
        }
        if (filter.coolness > 0) {
          data[i + 2] = Math.min(255, data[i + 2] + filter.coolness * 2);
          data[i + 1] = Math.min(255, data[i + 1] + filter.coolness);
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);
  }, [filter]);

  const applyVignette = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number) => {
    if (!filter.vignette.enabled || filter.vignette.intensity === 0) return;

    const centerX = width / 2;
    const centerY = height / 2;
    const maxDistance = Math.sqrt(centerX * centerX + centerY * centerY) * (filter.vignette.size / 100);

    const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, maxDistance);
    gradient.addColorStop(0, `rgba(0,0,0,0)`);
    gradient.addColorStop(1, `rgba(0,0,0,${filter.vignette.intensity / 100})`);

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }, [filter.vignette]);

  // Event handlers (keep the same logic from original)
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (tool === 'text' && !isDraggingText) {
      const newTextElement: TextElement = {
        id: Date.now().toString(),
        text: '点击编辑文字',
        x,
        y,
        fontSize: textConfig.fontSize,
        fontFamily: textConfig.fontFamily,
        color: textConfig.color,
        bold: textConfig.bold,
        italic: textConfig.italic,
        underline: textConfig.underline,
        stroke: { ...textConfig.stroke },
        alignment: textConfig.alignment,
        opacity: textConfig.opacity
      };
      setTextElements(prev => [...prev, newTextElement]);
      addLayer('text', newTextElement, `文字层 ${layers.length + 1}`);
      setEditingText(newTextElement);
      setSelectedTextId(newTextElement.id);
      saveToHistory({
        type: 'text',
        description: '添加文字元素',
        details: { text: newTextElement.text, position: { x, y } }
      });
    } else if (tool === 'draw' && drawOperation === 'select') {
      selectDrawingAtPoint(x, y);
    }
  };

  const selectDrawingAtPoint = (x: number, y: number) => {
    let selectedId: string | null = null;

    for (let i = drawingPaths.length - 1; i >= 0; i--) {
      const path = drawingPaths[i];
      if (isPointInDrawing(path, x, y)) {
        selectedId = path.id;
        break;
      }
    }

    setSelectedDrawingId(selectedId);
    setDrawingPaths(prev =>
      prev.map(path => ({
        ...path,
        selected: path.id === selectedId
      }))
    );
  };

  const isPointInDrawing = (path: DrawingPath, x: number, y: number): boolean => {
    if (path.shapeType && path.startPoint && path.endPoint) {
      const startX = path.startPoint.x;
      const startY = path.startPoint.y;
      const endX = path.endPoint.x;
      const endY = path.endPoint.y;
      const minX = Math.min(startX, endX);
      const maxX = Math.max(startX, endX);
      const minY = Math.min(startY, endY);
      const maxY = Math.max(startY, endY);
      return x >= minX - 10 && x <= maxX + 10 && y >= minY - 10 && y <= maxY + 10;
    } else if (path.points.length > 0) {
      const lastPoint = path.points[path.points.length - 1];
      return Math.sqrt(Math.pow(x - lastPoint.x, 2) + Math.pow(y - lastPoint.y, 2)) < path.width + 10;
    }
    return false;
  };

  const isPointInText = (text: TextElement, x: number, y: number, ctx: CanvasRenderingContext2D): boolean => {
    ctx.font = `${text.bold ? 'bold ' : ''}${text.italic ? 'italic ' : ''}${text.fontSize}px ${text.fontFamily}`;
    const metrics = ctx.measureText(text.text);
    const textHeight = text.fontSize;
    const padding = 5;

    let textX = text.x;
    let textWidth = metrics.width;

    if (text.alignment === 'center') {
      textX = text.x - textWidth / 2;
    } else if (text.alignment === 'right') {
      textX = text.x - textWidth;
    }

    return x >= textX - padding &&
      x <= textX + textWidth + padding &&
      y >= text.y - textHeight - padding &&
      y <= text.y + padding;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setMouseDownPos({ x, y });

    if (tool === 'draw') {
      if (drawConfig.brushType !== 'shape') {
        const newPath: DrawingPath = {
          id: Date.now().toString(),
          points: [{ x, y }],
          color: drawConfig.color,
          width: drawConfig.width,
          brushType: drawConfig.brushType
        };
        setCurrentPath(newPath);
        setIsDrawing(true);
      } else {
        const newPath: DrawingPath = {
          id: Date.now().toString(),
          points: [],
          color: drawConfig.color,
          width: drawConfig.width,
          brushType: drawConfig.brushType,
          shapeType: drawConfig.shapeType,
          startPoint: { x, y },
          endPoint: { x, y }
        };
        setCurrentPath(newPath);
        setIsDrawing(true);
      }
    } else if (tool === 'text' && selectedTextId) {
      const selectedText = textElements.find(text => text.id === selectedTextId);
      if (selectedText) {
        setIsDragging(true);
        setIsDraggingText(true);
        setDragStart({ x, y });
        setOriginalPosition({ x: selectedText.x, y: selectedText.y });
      }
    } else if (selectedDrawingId) {
      const selectedDrawing = drawingPaths.find(path => path.id === selectedDrawingId);
      if (selectedDrawing) {
        setIsDragging(true);
        setDragStart({ x, y });

        if (drawOperation === 'move') {
          setOriginalPosition({
            x: selectedDrawing.transform?.translateX || 0,
            y: selectedDrawing.transform?.translateY || 0
          });
        } else if (drawOperation === 'scale') {
          setOriginalPosition({
            x: selectedDrawing.transform?.scale || 1,
            y: 0
          });
        }
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (isDrawing && currentPath && tool === 'draw') {
      if (currentPath.brushType !== 'shape') {
        setCurrentPath(prev => prev ? {
          ...prev,
          points: [...prev.points, { x, y }]
        } : null);
      } else {
        setCurrentPath(prev => prev ? {
          ...prev,
          endPoint: { x, y }
        } : null);
      }
    } else if (isDragging && selectedTextId && tool === 'text') {
      const dx = x - dragStart.x;
      const dy = y - dragStart.y;

      setTextElements(prev =>
        prev.map(text =>
          text.id === selectedTextId
            ? { ...text, x: originalPosition.x + dx, y: originalPosition.y + dy }
            : text
        )
      );
    } else if (isDragging && selectedDrawingId && tool === 'draw') {
      const dx = x - dragStart.x;
      const dy = y - dragStart.y;

      if (drawOperation === 'move') {
        setDrawingPaths(prev =>
          prev.map(path =>
            path.id === selectedDrawingId
              ? {
                ...path,
                transform: {
                  scale: path.transform?.scale || 1,
                  rotation: path.transform?.rotation || 0,
                  translateX: originalPosition.x + dx,
                  translateY: originalPosition.y + dy
                }
              }
              : path
          )
        );
      } else if (drawOperation === 'scale') {
        const scaleFactor = 1 + (dx + dy) / 100;
        const newScale = Math.max(0.1, Math.min(5, originalPosition.x * scaleFactor));

        setDrawingPaths(prev =>
          prev.map(path =>
            path.id === selectedDrawingId
              ? {
                ...path,
                transform: {
                  scale: newScale,
                  rotation: path.transform?.rotation || 0,
                  translateX: path.transform?.translateX || 0,
                  translateY: path.transform?.translateY || 0
                }
              }
              : path
          )
        );
      }
    }
  };

  const handleMouseUp = () => {
    if (mouseDownPos && !isDragging) {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          let clickedOnText = false;

          for (let i = textElements.length - 1; i >= 0; i--) {
            const text = textElements[i];
            if (isPointInText(text, mouseDownPos.x, mouseDownPos.y, ctx)) {
              setSelectedTextId(text.id);
              setEditingText(text);
              clickedOnText = true;
              break;
            }
          }

          if (tool === 'text' && !isDraggingText && !clickedOnText) {
            const newTextElement: TextElement = {
              id: Date.now().toString(),
              text: '点击编辑文字',
              x: mouseDownPos.x,
              y: mouseDownPos.y,
              fontSize: textConfig.fontSize,
              fontFamily: textConfig.fontFamily,
              color: textConfig.color,
              bold: textConfig.bold,
              italic: textConfig.italic,
              underline: textConfig.underline,
              stroke: { ...textConfig.stroke },
              alignment: textConfig.alignment,
              opacity: textConfig.opacity
            };
            setTextElements(prev => [...prev, newTextElement]);
            addLayer('text', newTextElement, `文字层 ${layers.length + 1}`);
            setEditingText(newTextElement);
            setSelectedTextId(newTextElement.id);
            saveToHistory({
              type: 'text',
              description: '添加文字元素',
              details: { text: newTextElement.text, position: { x: mouseDownPos.x, y: mouseDownPos.y } }
            });
          } else if (tool === 'draw' && drawOperation === 'select') {
            selectDrawingAtPoint(mouseDownPos.x, mouseDownPos.y);
          } else if (tool === 'text' && selectedTextId && !clickedOnText) {
            setSelectedTextId(null);
            setEditingText(null);
          }
        }
      }
    }

    if (isDrawing && currentPath) {
      setDrawingPaths(prev => [...prev, currentPath]);
      setCurrentPath(null);
      setIsDrawing(false);
      saveToHistory({
        type: 'draw',
        description: `${currentPath.brushType === 'eraser' ? '橡皮擦' : '绘画'}操作`,
        details: { brushType: currentPath.brushType, color: currentPath.color, width: currentPath.width }
      });
    } else if (isDragging && selectedTextId) {
      setIsDragging(false);
      saveToHistory({
        type: 'text',
        description: '移动文字元素',
        details: { textId: selectedTextId }
      });
    }
    setIsDragging(false);
    setIsDraggingText(false);
    setMouseDownPos(null);
  };

  const updateTextElement = (updatedText: TextElement) => {
    setTextElements(prev =>
      prev.map(text => text.id === updatedText.id ? updatedText : text)
    );
    setEditingText(updatedText);
  };

  const deleteSelectedText = () => {
    if (selectedTextId) {
      setTextElements(prev => prev.filter(text => text.id !== selectedTextId));
      setSelectedTextId(null);
      setEditingText(null);
      saveToHistory({
        type: 'text',
        description: '删除文字元素',
        details: { textId: selectedTextId }
      });
    }
  };

  const updateDrawingColor = (drawingId: string, color: string) => {
    setDrawingPaths(prev =>
      prev.map(path =>
        path.id === drawingId ? { ...path, color } : path
      )
    );
    saveToHistory({
      type: 'draw',
      description: '修改涂鸦颜色',
      details: { drawingId, color }
    });
  };

  const deleteSelectedDrawing = () => {
    if (selectedDrawingId) {
      setDrawingPaths(prev => prev.filter(path => path.id !== selectedDrawingId));
      setSelectedDrawingId(null);
      saveToHistory({
        type: 'draw',
        description: '删除涂鸦元素',
        details: { drawingId: selectedDrawingId }
      });
    }
  };

  const addLayer = (type: 'text' | 'drawing', data: TextElement | DrawingPath, name: string) => {
    const newLayer: Layer = {
      id: Date.now().toString(),
      type,
      visible: true,
      locked: false,
      opacity: 100,
      name,
      data,
      order: layers.length
    };
    setLayers(prev => [...prev, newLayer]);
    setSelectedLayerId(newLayer.id);
  };

  const updateLayer = (layerId: string, updates: Partial<Layer>) => {
    setLayers(prev =>
      prev.map(layer =>
        layer.id === layerId ? { ...layer, ...updates } : layer
      )
    );
  };

  const deleteLayer = (layerId: string) => {
    setLayers(prev => prev.filter(layer => layer.id !== layerId));
    if (selectedLayerId === layerId) {
      setSelectedLayerId(null);
    }
  };

  const moveLayer = (layerId: string, direction: 'up' | 'down') => {
    setLayers(prev => {
      const index = prev.findIndex(layer => layer.id === layerId);
      if (index === -1) return prev;

      const newIndex = direction === 'up' ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= prev.length) return prev;

      const newLayers = [...prev];
      [newLayers[index], newLayers[newIndex]] = [newLayers[newIndex], newLayers[index]];
      return newLayers.map((layer, idx) => ({ ...layer, order: idx }));
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id) {
      let dragOldIndex = -1;
      let dragNewIndex = -1;

      setLayers((items) => {
        dragOldIndex = items.findIndex((item) => item.id === active.id);
        dragNewIndex = items.findIndex((item) => item.id === over?.id);

        const newLayers = arrayMove(items, dragOldIndex, dragNewIndex);
        return newLayers.map((layer, index) => ({ ...layer, order: index }));
      });

      saveToHistory({
        type: 'text',
        description: '重新排列图层',
        details: { oldIndex: dragOldIndex, newIndex: dragNewIndex }
      });
    }
  };

  const exportImage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const imageData = canvas.toDataURL('image/png');

    if (onFinish) {
      onFinish(imageData);
    }

    if (onSave) {
      onSave(imageData);
    } else if (!onFinish) {
      const link = document.createElement('a');
      link.download = 'edited-image.png';
      link.href = imageData;
      link.click();
    }
  };

  const rotateLeft = () => {
    setTransform(prev => ({ ...prev, rotation: prev.rotation - 90 }));
    saveToHistory({
      type: 'transform',
      description: '向左旋转90度',
      details: { transformation: 'rotate', value: -90 }
    });
  };

  const flipHorizontal = () => {
    setTransform(prev => ({ ...prev, skewX: prev.skewX === 0 ? 1 : 0 }));
    saveToHistory({
      type: 'transform',
      description: '水平翻转',
      details: { transformation: 'flip', direction: 'horizontal' }
    });
  };

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    if (onThemeChange) {
      onThemeChange(newTheme);
    }
  };

  const toggleCropMode = () => {
    if (!cropMode && canvasRef.current) {
      const canvas = canvasRef.current;
      const rect = canvas.getBoundingClientRect();
      setCropRect({
        x: rect.width * 0.1,
        y: rect.height * 0.1,
        width: rect.width * 0.8,
        height: rect.height * 0.8
      });
    }
    setCropMode(!cropMode);
  };

  const applyCrop = () => {
    if (!canvasRef.current || !imageRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const croppedCanvas = document.createElement('canvas');
    const croppedCtx = croppedCanvas.getContext('2d');
    if (!croppedCtx) return;

    croppedCanvas.width = cropRect.width;
    croppedCanvas.height = cropRect.height;

    const imageData = ctx.getImageData(cropRect.x, cropRect.y, cropRect.width, cropRect.height);
    croppedCtx.putImageData(imageData, 0, 0);

    canvas.width = cropRect.width;
    canvas.height = cropRect.height;
    ctx.drawImage(croppedCanvas, 0, 0);

    setCropMode(false);
    saveToHistory({
      type: 'crop',
      description: '应用裁剪',
      details: { cropArea: cropRect }
    });
  };

  const handleCropMouseDown = (e: React.MouseEvent, handle?: string) => {
    e.stopPropagation();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setCropStartPos({ x, y });
    setInitialCropRect({ ...cropRect });

    if (handle) {
      setIsResizingCrop(handle);
    } else {
      if (x >= cropRect.x && x <= cropRect.x + cropRect.width &&
        y >= cropRect.y && y <= cropRect.y + cropRect.height) {
        setIsDraggingCrop(true);
      } else {
        setCropRect({ x, y, width: 0, height: 0 });
        setIsResizingCrop('bottom-right');
      }
    }
  };

  const handleCropMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingCrop && !isResizingCrop) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const deltaX = x - cropStartPos.x;
    const deltaY = y - cropStartPos.y;

    if (isDraggingCrop) {
      const newX = Math.max(0, Math.min(canvas.width - initialCropRect.width, initialCropRect.x + deltaX));
      const newY = Math.max(0, Math.min(canvas.height - initialCropRect.height, initialCropRect.y + deltaY));

      setCropRect({
        x: newX,
        y: newY,
        width: initialCropRect.width,
        height: initialCropRect.height
      });
    } else if (isResizingCrop) {
      let newRect = { ...initialCropRect };

      switch (isResizingCrop) {
        case 'top-left':
          newRect.x = Math.max(0, initialCropRect.x + deltaX);
          newRect.y = Math.max(0, initialCropRect.y + deltaY);
          newRect.width = initialCropRect.width - deltaX;
          newRect.height = initialCropRect.height - deltaY;
          break;
        case 'top-right':
          newRect.y = Math.max(0, initialCropRect.y + deltaY);
          newRect.width = initialCropRect.width + deltaX;
          newRect.height = initialCropRect.height - deltaY;
          break;
        case 'bottom-left':
          newRect.x = Math.max(0, initialCropRect.x + deltaX);
          newRect.width = initialCropRect.width - deltaX;
          newRect.height = initialCropRect.height + deltaY;
          break;
        case 'bottom-right':
          newRect.width = initialCropRect.width + deltaX;
          newRect.height = initialCropRect.height + deltaY;
          break;
        case 'top-center':
          newRect.y = Math.max(0, initialCropRect.y + deltaY);
          newRect.height = initialCropRect.height - deltaY;
          break;
        case 'bottom-center':
          newRect.height = initialCropRect.height + deltaY;
          break;
        case 'left-center':
          newRect.x = Math.max(0, initialCropRect.x + deltaX);
          newRect.width = initialCropRect.width - deltaX;
          break;
        case 'right-center':
          newRect.width = initialCropRect.width + deltaX;
          break;
      }

      if (cropAspectRatio !== 'free') {
        let aspectRatio = 1;
        switch (cropAspectRatio) {
          case '1:1':
            aspectRatio = 1;
            break;
          case '4:3':
            aspectRatio = 4 / 3;
            break;
          case '16:9':
            aspectRatio = 16 / 9;
            break;
          case '3:2':
            aspectRatio = 3 / 2;
            break;
        }

        if (['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(isResizingCrop)) {
          const newAspectRatio = newRect.width / newRect.height;
          if (newAspectRatio > aspectRatio) {
            newRect.width = newRect.height * aspectRatio;
          } else {
            newRect.height = newRect.width / aspectRatio;
          }
        }
      }

      newRect.width = Math.max(20, Math.min(canvas.width - newRect.x, newRect.width));
      newRect.height = Math.max(20, Math.min(canvas.height - newRect.y, newRect.height));

      setCropRect(newRect);
    }
  };

  const handleCropMouseUp = () => {
    setIsDraggingCrop(false);
    setIsResizingCrop(null);
  };

  const handlePanelMouseDown = (e: React.MouseEvent, panelName: string) => {
    e.stopPropagation();
    setDraggingPanel(panelName);
    setPanelDragStart({ x: e.clientX, y: e.clientY });
  };

  const handlePanelMouseMove = (e: React.MouseEvent) => {
    if (!draggingPanel) return;

    const currentX = e.clientX;
    const currentY = e.clientY;
    const deltaX = currentX - panelDragStart.x;
    const deltaY = currentY - panelDragStart.y;

    setPanelPositions(prev => {
      const currentPanel = prev[draggingPanel as keyof typeof prev];
      const panelWidth = 280;
      const panelHeight = 400;

      const newX = Math.max(0, Math.min(window.innerWidth - panelWidth, currentPanel.x + deltaX));
      const newY = Math.max(0, Math.min(window.innerHeight - panelHeight, currentPanel.y + deltaY));

      return {
        ...prev,
        [draggingPanel]: {
          x: newX,
          y: newY
        }
      };
    });

    setPanelDragStart({ x: currentX, y: currentY });
  };

  const handlePanelMouseUp = () => {
    setDraggingPanel(null);
  };

  const togglePanel = (panelName: string) => {
    setPanelStates(prev => ({
      ...prev,
      [panelName]: panelName in prev ? !prev[panelName as keyof typeof prev] : false
    }));
  };

  const setCropAspectRatio = (ratio: string) => {
    setCropAspectRatioState(ratio);

    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    let newWidth = cropRect.width;
    let newHeight = cropRect.height;

    switch (ratio) {
      case '1:1':
        const squareSize = Math.min(cropRect.width, cropRect.height);
        newWidth = squareSize;
        newHeight = squareSize;
        break;
      case '4:3':
        if (cropRect.width / cropRect.height > 4 / 3) {
          newWidth = cropRect.height * (4 / 3);
        } else {
          newHeight = cropRect.width * (3 / 4);
        }
        break;
      case '16:9':
        if (cropRect.width / cropRect.height > 16 / 9) {
          newWidth = cropRect.height * (16 / 9);
        } else {
          newHeight = cropRect.width * (9 / 16);
        }
        break;
      case '3:2':
        if (cropRect.width / cropRect.height > 3 / 2) {
          newWidth = cropRect.height * (3 / 2);
        } else {
          newHeight = cropRect.width * (2 / 3);
        }
        break;
      case 'free':
      default:
        return;
    }

    const maxX = canvas.width - newWidth;
    const maxY = canvas.height - newHeight;

    const newX = Math.max(0, Math.min(maxX, cropRect.x + (cropRect.width - newWidth) / 2));
    const newY = Math.max(0, Math.min(maxY, cropRect.y + (cropRect.height - newHeight) / 2));

    setCropRect({
      x: newX,
      y: newY,
      width: newWidth,
      height: newHeight
    });
  };

  const selectAllCrop = () => {
    if (canvasRef.current) {
      const canvas = canvasRef.current;
      setCropRect({
        x: 0,
        y: 0,
        width: canvas.width,
        height: canvas.height
      });
    }
  };

  const handleHistoryItemClick = (index: number) => {
    const targetState = history[index];
    setTransform(targetState.transform);
    setFilter(targetState.filter);
    setTextElements(targetState.textElements);
    setDrawingPaths(targetState.drawingPaths);
    setLayers(targetState.layers);
    setHistoryIndex(index);
  };

  const clearHistory = () => {
    setHistory([]);
    setHistoryIndex(-1);
  };

  useEffect(() => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      setIsLoaded(true);
      if (imageRef.current) {
        imageRef.current = image;
      }
      if (history.length === 0) {
        setTimeout(() => {
          saveToHistory({
            type: 'initial',
            description: '加载图片',
            details: { imageSrc }
          });
        }, 100);
      }
    };
    image.src = imageSrc;
    imageRef.current = image;
  }, [imageSrc, history.length, saveToHistory]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Delete' && selectedTextId) {
        deleteSelectedText();
      }
      if (e.key === 'Delete' && selectedDrawingId) {
        deleteSelectedDrawing();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedTextId, selectedDrawingId]);

  return (
    <div className="image-editor" style={{ backgroundImage: `URL(${imageSrc})` }}>
      <Sidebar
        tool={tool}
        onSetTool={setTool}
        onToggleCropMode={toggleCropMode}
      />

      <Toolbar
        theme={theme}
        historyIndex={historyIndex}
        historyLength={history.length}
        onUndo={undo}
        onRedo={redo}
        onRotateLeft={rotateLeft}
        onFlipHorizontal={flipHorizontal}
        onToggleTheme={toggleTheme}
        onExport={exportImage}
      />

      <Canvas
        width={width}
        height={height}
        theme={theme}
        transform={transform}
        filter={filter}
        textElements={textElements}
        drawingPaths={drawingPaths}
        selectedTextId={selectedTextId}
        isLoaded={isLoaded}
        cropMode={cropMode}
        cropRect={cropRect}
        currentPath={currentPath}
        tool={tool}
        isDrawing={isDrawing}
        isDraggingText={isDraggingText}
        imageRef={imageRef}
        onCanvasClick={handleCanvasClick}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onCropMouseDown={handleCropMouseDown}
        onCropMouseMove={handleCropMouseMove}
        onCropMouseUp={handleCropMouseUp}
        applyFilters={applyFilters}
        applyAdvancedFilters={applyAdvancedFilters}
        applyVignette={applyVignette}
        isPointInText={isPointInText}
      />

      {tool === 'filter' && (
        <FilterPanel
          filter={filter}
          panelStates={panelStates}
          panelPositions={panelPositions}
          draggingPanel={draggingPanel}
          onUpdateFilter={updateFilter}
          onUpdateDropShadow={updateDropShadow}
          onUpdateVignette={updateVignette}
          onTogglePanel={togglePanel}
          onPanelMouseDown={handlePanelMouseDown}
          getFilterName={getFilterName}
          getDropShadowName={getDropShadowName}
          getVignetteName={getVignetteName}
        />
      )}

      {tool === 'text' && (
        <TextPanel
          editingText={editingText}
          textConfig={textConfig}
          panelStates={panelStates}
          panelPositions={panelPositions}
          draggingPanel={draggingPanel}
          onUpdateTextElement={updateTextElement}
          onDeleteSelectedText={deleteSelectedText}
          onSetTextConfig={(config) => setTextConfig(prev => ({ ...prev, ...config }))}
          onTogglePanel={togglePanel}
          onPanelMouseDown={handlePanelMouseDown}
        />
      )}

      {tool === 'crop' && (
        <CropPanel
          cropMode={cropMode}
          cropAspectRatio={cropAspectRatio}
          panelStates={panelStates}
          panelPositions={panelPositions}
          draggingPanel={draggingPanel}
          onSetCropAspectRatio={setCropAspectRatio}
          onToggleCropMode={toggleCropMode}
          onSelectAllCrop={selectAllCrop}
          onTogglePanel={togglePanel}
          onPanelMouseDown={handlePanelMouseDown}
        />
      )}

      {tool === 'draw' && (
        <DrawPanel
          drawConfig={drawConfig}
          drawOperation={drawOperation}
          selectedDrawingId={selectedDrawingId}
          drawingPaths={drawingPaths}
          panelStates={panelStates}
          panelPositions={panelPositions}
          draggingPanel={draggingPanel}
          onSetDrawConfig={(config) => setDrawConfig(prev => ({ ...prev, ...config }))}
          onSetDrawOperation={setDrawOperation}
          onUpdateDrawingColor={updateDrawingColor}
          onDeleteSelectedDrawing={deleteSelectedDrawing}
          onTogglePanel={togglePanel}
          onPanelMouseDown={handlePanelMouseDown}
        />
      )}

      <HistoryPanel
        history={history}
        historyIndex={historyIndex}
        panelStates={panelStates}
        panelPositions={panelPositions}
        draggingPanel={draggingPanel}
        onHistoryItemClick={handleHistoryItemClick}
        onClearHistory={clearHistory}
        onTogglePanel={togglePanel}
        onPanelMouseDown={handlePanelMouseDown}
      />

      <BottomToolbar
        transform={transform}
        onScaleChange={(scale) => setTransform(prev => ({ ...prev, scale }))}
        onRotationChange={(rotation) => setTransform(prev => ({ ...prev, rotation }))}
      />

      {/* Global mouse event listeners for panel dragging */}
      {draggingPanel && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            cursor: 'grabbing',
            zIndex: 1000
          }}
          onMouseMove={handlePanelMouseMove}
          onMouseUp={handlePanelMouseUp}
          onMouseLeave={handlePanelMouseUp}
        />
      )}

      {/* Crop overlay */}
      {cropMode && cropRect.width > 0 && cropRect.height > 0 && (
        <div className="crop-overlay">
          <div className="crop-overlay-top" style={{
            left: 0,
            top: 0,
            width: '100%',
            height: cropRect.y
          }} />
          <div className="crop-overlay-bottom" style={{
            left: 0,
            top: cropRect.y + cropRect.height,
            width: '100%',
            height: `calc(100% - ${cropRect.y + cropRect.height}px)`
          }} />
          <div className="crop-overlay-left" style={{
            left: 0,
            top: cropRect.y,
            width: cropRect.x,
            height: cropRect.height
          }} />
          <div className="crop-overlay-right" style={{
            left: cropRect.x + cropRect.width,
            top: cropRect.y,
            width: `calc(100% - ${cropRect.x + cropRect.width}px)`,
            height: cropRect.height
          }} />

          <div
            className="crop-selection"
            style={{
              left: cropRect.x,
              top: cropRect.y,
              width: cropRect.width,
              height: cropRect.height
            }}
            onMouseDown={(e) => handleCropMouseDown(e)}
          >
            <div className="crop-grid">
              <div className="crop-grid-line vertical" style={{ left: '33.33%' }} />
              <div className="crop-grid-line vertical" style={{ left: '66.66%' }} />
              <div className="crop-grid-line horizontal" style={{ top: '33.33%' }} />
              <div className="crop-grid-line horizontal" style={{ top: '66.66%' }} />
            </div>

            <div
              className="crop-handle top-left"
              onMouseDown={(e) => handleCropMouseDown(e, 'top-left')}
            />
            <div
              className="crop-handle top-right"
              onMouseDown={(e) => handleCropMouseDown(e, 'top-right')}
            />
            <div
              className="crop-handle bottom-left"
              onMouseDown={(e) => handleCropMouseDown(e, 'bottom-left')}
            />
            <div
              className="crop-handle bottom-right"
              onMouseDown={(e) => handleCropMouseDown(e, 'bottom-right')}
            />

            <div
              className="crop-handle top-center"
              onMouseDown={(e) => handleCropMouseDown(e, 'top-center')}
            />
            <div
              className="crop-handle bottom-center"
              onMouseDown={(e) => handleCropMouseDown(e, 'bottom-center')}
            />
            <div
              className="crop-handle left-center"
              onMouseDown={(e) => handleCropMouseDown(e, 'left-center')}
            />
            <div
              className="crop-handle right-center"
              onMouseDown={(e) => handleCropMouseDown(e, 'right-center')}
            />
          </div>

          <div className="crop-controls">
            <button className="crop-btn crop-apply" onClick={applyCrop}>
              ✓ 应用裁剪
            </button>
            <button className="crop-btn crop-cancel" onClick={() => setCropMode(false)}>
              ✕ 取消
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// Keep the SortableLayer component for layer management
interface SortableLayerProps {
  layer: Layer;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onVisibilityToggle: (id: string, visible: boolean) => void;
  onDelete: (id: string) => void;
}

const SortableLayer: React.FC<SortableLayerProps> = ({
  layer,
  isSelected,
  onSelect,
  onVisibilityToggle,
  onDelete
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: layer.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`layer-item ${isSelected ? 'selected' : ''} ${isDragging ? 'dragging' : ''}`}
      onClick={() => onSelect(layer.id)}
    >
      <div className="layer-info">
        <div
          className="drag-handle"
          {...attributes}
          {...listeners}
        >
          ⋮⋮
        </div>
        <input
          type="checkbox"
          checked={layer.visible}
          onChange={(e) => onVisibilityToggle(layer.id, e.target.checked)}
          onClick={(e) => e.stopPropagation()}
        />
        <span className="layer-name">{layer.name}</span>
      </div>
      <div className="layer-actions">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(layer.id);
          }}
        >
          ×
        </button>
      </div>
    </div>
  );
};

export default ImageEditor;