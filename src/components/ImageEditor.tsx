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
import {
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import 'context-filter-polyfill';
import '../theme.css';
import './ImageEditor.css';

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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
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
  const filterDebounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);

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
    alignment: 'left' as const,
    opacity: 100
  });

  const [drawConfig, setDrawConfig] = useState({
    color: '#000000',
    width: 5,
    brushType: 'brush' as 'brush' | 'pencil' | 'marker' | 'eraser' | 'shape',
    shapeType: 'line' as const
  });

  const [editingText, setEditingText] = useState<TextElement | null>(null);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [originalPosition, setOriginalPosition] = useState({ x: 0, y: 0 });
  const [isDraggingText, setIsDraggingText] = useState(false);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [drawOperation, setDrawOperation] = useState<'draw' | 'select' | 'move' | 'scale'>('draw');

  // Draggable panel states
  const [panelPositions, setPanelPositions] = useState({
    filter: { x: 20, y: 80 },
    text: { x: 20, y: 80 },
    draw: { x: 20, y: 80 },
    crop: { x: 20, y: 80 }
  });
  const [draggingPanel, setDraggingPanel] = useState<string | null>(null);
  const [panelDragStart, setPanelDragStart] = useState({ x: 0, y: 0 });

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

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
    setFilter(prev => {
      const newFilter = { ...prev, [key]: value };
      return newFilter;
    });

    // 防抖处理：收集所有滤镜变化，500ms后统一保存一次历史记录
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
        // 只保存一条综合的历史记录
        const changes = Array.from(pendingFilterChanges.values());
        const mainChange = changes[changes.length - 1]; // 取最后一个变化作为主要描述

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

    // 保存到历史记录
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

    // 保存到历史记录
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

    // 基础滤镜
    if (filter.blur > 0) filters.push(`blur(${filter.blur}px)`);
    if (filter.brightness !== 100) filters.push(`brightness(${filter.brightness + filter.exposure * 20}%)`);
    if (filter.contrast !== 100) filters.push(`contrast(${filter.contrast}%)`);
    if (filter.saturate !== 100) filters.push(`saturate(${filter.saturate + filter.vibrance}%)`);
    if (filter.sepia > 0) filters.push(`sepia(${filter.sepia}%)`);
    if (filter.grayscale > 0) filters.push(`grayscale(${filter.grayscale}%)`);
    if (filter.hueRotate !== 0) filters.push(`hue-rotate(${filter.hueRotate + filter.warmth - filter.coolness}deg)`);
    if (filter.invert > 0) filters.push(`invert(${filter.invert}%)`);
    if (filter.opacity !== 100) filters.push(`opacity(${filter.opacity}%)`);

    // 阴影滤镜
    if (filter.dropShadow.enabled) {
      filters.push(`drop-shadow(${filter.dropShadow.offsetX}px ${filter.dropShadow.offsetY}px ${filter.dropShadow.blur}px ${filter.dropShadow.color})`);
    }

    // 复古效果 (通过组合多种滤镜实现)
    if (filter.vintage > 0) {
      const vintageAmount = filter.vintage / 100;
      filters.push(`sepia(${20 * vintageAmount}%)`);
      filters.push(`contrast(${90 + 10 * vintageAmount}%)`);
      filters.push(`brightness(${110 + 10 * vintageAmount}%)`);
      filters.push(`hue-rotate(${-10 * vintageAmount}deg)`);
    }

    ctx.filter = filters.length > 0 ? filters.join(' ') : 'none';
  }, [filter]);

  // 应用高级滤镜效果的辅助函数
  const applyAdvancedFilters = useCallback((ctx: CanvasRenderingContext2D, imageData: ImageData) => {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;

    // Gamma调整
    if (filter.gamma !== 1) {
      const gammaCorrection = 1 / filter.gamma;
      for (let i = 0; i < data.length; i += 4) {
        data[i] = Math.pow(data[i] / 255, gammaCorrection) * 255;     // R
        data[i + 1] = Math.pow(data[i + 1] / 255, gammaCorrection) * 255; // G
        data[i + 2] = Math.pow(data[i + 2] / 255, gammaCorrection) * 255; // B
      }
    }

    // 高光和阴影调整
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

    // 暖色调/冷色调
    if (filter.warmth !== 0 || filter.coolness !== 0) {
      for (let i = 0; i < data.length; i += 4) {
        if (filter.warmth > 0) {
          data[i] = Math.min(255, data[i] + filter.warmth * 2);     // 增加红色
          data[i + 1] = Math.min(255, data[i + 1] + filter.warmth); // 略增加绿色
        }
        if (filter.coolness > 0) {
          data[i + 2] = Math.min(255, data[i + 2] + filter.coolness * 2); // 增加蓝色
          data[i + 1] = Math.min(255, data[i + 1] + filter.coolness);     // 略增加绿色
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);
  }, [filter]);

  // 应用晕影效果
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

  const drawImage = useCallback(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!canvas || !image || !isLoaded) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();

    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(transform.scale, transform.scale);
    ctx.rotate((transform.rotation * Math.PI) / 180);
    ctx.transform(1, transform.skewY, transform.skewX, 1, 0, 0);
    ctx.translate(transform.translateX, transform.translateY);

    applyFilters(ctx);

    ctx.drawImage(
      image,
      -image.width / 2,
      -image.height / 2,
      image.width,
      image.height
    );

    ctx.restore();

    // 应用高级滤镜效果 (像素级处理)
    if (filter.gamma !== 1 || filter.highlights !== 0 || filter.shadows !== 0 || filter.warmth !== 0 || filter.coolness !== 0) {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      applyAdvancedFilters(ctx, imageData);
    }

    // 应用晕影效果
    applyVignette(ctx, canvas.width, canvas.height);

    drawingPaths.forEach(path => {
      ctx.save();
      ctx.strokeStyle = path.color;
      ctx.lineWidth = path.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (path.brushType === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
      }

      ctx.beginPath();

      if (path.shapeType && path.startPoint && path.endPoint) {
        // 绘制形状
        const startX = path.startPoint.x;
        const startY = path.startPoint.y;
        const endX = path.endPoint.x;
        const endY = path.endPoint.y;
        const width = Math.abs(endX - startX);
        const height = Math.abs(endY - startY);
        const minX = Math.min(startX, endX);
        const minY = Math.min(startY, endY);

        switch (path.shapeType) {
          case 'line':
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
            break;
          case 'curve':
            ctx.moveTo(startX, startY);
            const cpX = (startX + endX) / 2;
            const cpY = Math.min(startY, endY) - Math.abs(endY - startY) / 2;
            ctx.quadraticCurveTo(cpX, cpY, endX, endY);
            break;
          case 'rectangle':
            ctx.rect(minX, minY, width, height);
            break;
          case 'circle':
            const radius = Math.max(width, height) / 2;
            const centerX = (startX + endX) / 2;
            const centerY = (startY + endY) / 2;
            ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
            break;
          case 'rounded-rect':
            const cornerRadius = Math.min(width, height) / 4;
            ctx.roundRect(minX, minY, width, height, cornerRadius);
            break;
        }
      } else if (path.points.length >= 2) {
        // 自由绘制
        ctx.moveTo(path.points[0].x, path.points[0].y);
        for (let i = 1; i < path.points.length; i++) {
          ctx.lineTo(path.points[i].x, path.points[i].y);
        }
      }

      ctx.stroke();
      ctx.restore();
    });

    textElements.forEach(textElement => {
      ctx.save();
      ctx.globalAlpha = textElement.opacity / 100;

      // Apply text stroke if enabled
      if (textElement.stroke.enabled) {
        ctx.strokeStyle = textElement.stroke.color;
        ctx.lineWidth = textElement.stroke.width;
        ctx.strokeText(textElement.text, textElement.x, textElement.y);
      }

      ctx.fillStyle = textElement.color;
      ctx.font = `${textElement.bold ? 'bold ' : ''}${textElement.italic ? 'italic ' : ''}${textElement.fontSize}px ${textElement.fontFamily}`;

      const lines = textElement.text.split('\n');
      lines.forEach((line, index) => {
        const y = textElement.y + (index * textElement.fontSize * 1.2);

        // Handle text alignment
        let x = textElement.x;
        if (textElement.alignment === 'center') {
          const textWidth = ctx.measureText(line).width;
          x = textElement.x - textWidth / 2;
        } else if (textElement.alignment === 'right') {
          const textWidth = ctx.measureText(line).width;
          x = textElement.x - textWidth;
        }

        ctx.fillText(line, x, y);

        if (textElement.underline) {
          const textWidth = ctx.measureText(line).width;
          ctx.beginPath();
          ctx.moveTo(x, y + 2);
          ctx.lineTo(x + textWidth, y + 2);
          ctx.strokeStyle = textElement.color;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      });

      // Draw selection outline if selected
      if (selectedTextId === textElement.id) {
        const metrics = ctx.measureText(textElement.text);
        ctx.strokeStyle = '#007bff';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(textElement.x - 5, textElement.y - textElement.fontSize - 5,
          metrics.width + 10, textElement.fontSize + 10);
        ctx.setLineDash([]);
      }

      ctx.restore();
    });
  }, [isLoaded, transform, filter, textElements, drawingPaths, applyFilters, applyAdvancedFilters, applyVignette]);

  useEffect(() => {
    drawImage();
  }, [drawImage]);

  useEffect(() => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      setIsLoaded(true);
      if (imageRef.current) {
        imageRef.current = image;
      }
      // Initialize history with the loaded image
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
      // 选择涂鸦内容
      selectDrawingAtPoint(x, y);
    }
  };

  const selectDrawingAtPoint = (x: number, y: number) => {
    let selectedId: string | null = null;

    // 从后向前检查，选择最上层的涂鸦
    for (let i = drawingPaths.length - 1; i >= 0; i--) {
      const path = drawingPaths[i];
      if (isPointInDrawing(path, x, y)) {
        selectedId = path.id;
        break;
      }
    }

    setSelectedDrawingId(selectedId);

    // 更新选中状态
    setDrawingPaths(prev =>
      prev.map(path => ({
        ...path,
        selected: path.id === selectedId
      }))
    );
  };

  const isPointInDrawing = (path: DrawingPath, x: number, y: number): boolean => {
    if (path.shapeType && path.startPoint && path.endPoint) {
      // 检查点是否在形状内
      const startX = path.startPoint.x;
      const startY = path.startPoint.y;
      const endX = path.endPoint.x;
      const endY = path.endPoint.y;

      const minX = Math.min(startX, endX);
      const maxX = Math.max(startX, endX);
      const minY = Math.min(startY, endY);
      const maxY = Math.max(startY, endY);

      // 简单的矩形碰撞检测
      return x >= minX - 10 && x <= maxX + 10 && y >= minY - 10 && y <= maxY + 10;
    } else if (path.points.length > 0) {
      // 自由绘制路径的简单碰撞检测
      const lastPoint = path.points[path.points.length - 1];
      return Math.sqrt(Math.pow(x - lastPoint.x, 2) + Math.pow(y - lastPoint.y, 2)) < path.width + 10;
    }
    return false;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (tool === 'draw') {
      if (drawConfig.brushType !== 'shape') {
        // 自由绘制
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
        // 形状绘制 - 记录起始点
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
      // Start dragging selected text
      const selectedText = textElements.find(text => text.id === selectedTextId);
      if (selectedText) {
        setIsDragging(true);
        setIsDraggingText(true);
        setDragStart({ x, y });
        setOriginalPosition({ x: selectedText.x, y: selectedText.y });
      }
    } else if (selectedDrawingId) {
      // Start dragging or scaling selected drawing
      const selectedDrawing = drawingPaths.find(path => path.id === selectedDrawingId);
      if (selectedDrawing) {
        setIsDragging(true);
        setDragStart({ x, y });

        if (drawOperation === 'move') {
          // 记录移动起始位置
          setOriginalPosition({
            x: selectedDrawing.transform?.translateX || 0,
            y: selectedDrawing.transform?.translateY || 0
          });
        } else if (drawOperation === 'scale') {
          // 记录缩放起始信息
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
        // 自由绘制 - 添加点
        setCurrentPath(prev => prev ? {
          ...prev,
          points: [...prev.points, { x, y }]
        } : null);
      } else {
        // 形状绘制 - 更新终点
        setCurrentPath(prev => prev ? {
          ...prev,
          endPoint: { x, y }
        } : null);
      }
    } else if (isDragging && selectedTextId && tool === 'text') {
      // Update text position while dragging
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
      // Update drawing position or scale while dragging
      const dx = x - dragStart.x;
      const dy = y - dragStart.y;

      if (drawOperation === 'move') {
        // 移动涂鸦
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
        // 缩放涂鸦
        const scaleFactor = 1 + (dx + dy) / 100; // 基于移动距离计算缩放因子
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
    // Reset dragging states to prevent accidental text insertion on mouse up
    setIsDragging(false);
    setIsDraggingText(false);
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

      // Update order values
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
        // Update order values to match new positions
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

    // Trigger onFinish event with base64 image data
    if (onFinish) {
      onFinish(imageData);
    }

    // Also trigger onSave for backward compatibility
    if (onSave) {
      onSave(imageData);
    } else if (!onFinish) {
      // Only auto-download if neither onSave nor onFinish is provided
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

    // Create a new canvas for the cropped image
    const croppedCanvas = document.createElement('canvas');
    const croppedCtx = croppedCanvas.getContext('2d');
    if (!croppedCtx) return;

    // Set cropped canvas dimensions
    croppedCanvas.width = cropRect.width;
    croppedCanvas.height = cropRect.height;

    // Copy the cropped area from the original canvas
    const imageData = ctx.getImageData(cropRect.x, cropRect.y, cropRect.width, cropRect.height);
    croppedCtx.putImageData(imageData, 0, 0);

    // Update the canvas size and draw the cropped image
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
      // Check if clicking inside crop area
      if (x >= cropRect.x && x <= cropRect.x + cropRect.width &&
        y >= cropRect.y && y <= cropRect.y + cropRect.height) {
        setIsDraggingCrop(true);
      } else {
        // Start new crop selection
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
      // Move the entire crop area
      const newX = Math.max(0, Math.min(canvas.width - initialCropRect.width, initialCropRect.x + deltaX));
      const newY = Math.max(0, Math.min(canvas.height - initialCropRect.height, initialCropRect.y + deltaY));

      setCropRect({
        x: newX,
        y: newY,
        width: initialCropRect.width,
        height: initialCropRect.height
      });
    } else if (isResizingCrop) {
      // Resize the crop area based on handle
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

      // Apply aspect ratio constraints if not free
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

        // Maintain aspect ratio during resize
        if (['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(isResizingCrop)) {
          const newAspectRatio = newRect.width / newRect.height;
          if (newAspectRatio > aspectRatio) {
            newRect.width = newRect.height * aspectRatio;
          } else {
            newRect.height = newRect.width / aspectRatio;
          }
        }
      }

      // Ensure crop area stays within canvas bounds
      newRect.width = Math.max(20, Math.min(canvas.width - newRect.x, newRect.width));
      newRect.height = Math.max(20, Math.min(canvas.height - newRect.y, newRect.height));

      setCropRect(newRect);
    }
  };

  const handleCropMouseUp = () => {
    setIsDraggingCrop(false);
    setIsResizingCrop(null);
  };

  // Panel drag handlers
  const handlePanelMouseDown = (e: React.MouseEvent, panelName: string) => {
    e.stopPropagation();
    setDraggingPanel(panelName);
    setPanelDragStart({ x: e.clientX, y: e.clientY });
  };

  const handlePanelMouseMove = (e: React.MouseEvent) => {
    if (!draggingPanel) return;

    const deltaX = e.clientX - panelDragStart.x;
    const deltaY = e.clientY - panelDragStart.y;

    setPanelPositions(prev => {
      const currentPanel = prev[draggingPanel as keyof typeof prev];
      const panelWidth = 280; // 面板宽度
      const panelHeight = 400; // 面板估算高度

      // 计算新的位置，确保面板不会移出视口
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

    setPanelDragStart({ x: e.clientX, y: e.clientY });
  };

  const handlePanelMouseUp = () => {
    setDraggingPanel(null);
  };

  const togglePanel = (panelName: keyof typeof panelStates) => {
    setPanelStates(prev => ({ ...prev, [panelName]: !prev[panelName] }));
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

    // Ensure crop area stays within canvas bounds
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

  return (
    <div className="image-editor" style={{ backgroundImage: `URL(${imageSrc})` }}>
      {/* Left Sidebar */}
      <div className="left-sidebar">
        <div
          className={`sidebar-tool ${tool === 'crop' ? 'active' : ''}`}
          onClick={() => {
            setTool('crop');
            toggleCropMode();
          }}
        >
          <div className="sidebar-tool-icon">✂️</div>
          <div className="sidebar-tool-text">裁剪</div>
        </div>
        <div
          className={`sidebar-tool ${tool === 'finetune' ? 'active' : ''}`}
          onClick={() => setTool('finetune')}
        >
          <div className="sidebar-tool-icon">🎛️</div>
          <div className="sidebar-tool-text">微调</div>
        </div>
        <div
          className={`sidebar-tool ${tool === 'filter' ? 'active' : ''}`}
          onClick={() => setTool('filter')}
        >
          <div className="sidebar-tool-icon">🎨</div>
          <div className="sidebar-tool-text">滤镜</div>
        </div>
        <div
          className={`sidebar-tool ${tool === 'text' ? 'active' : ''}`}
          onClick={() => setTool('text')}
        >
          <div className="sidebar-tool-icon">📝</div>
          <div className="sidebar-tool-text">文字</div>
        </div>
        <div
          className={`sidebar-tool ${tool === 'draw' ? 'active' : ''}`}
          onClick={() => setTool('draw')}
        >
          <div className="sidebar-tool-icon">🖊️</div>
          <div className="sidebar-tool-text">涂鸦</div>
        </div>
        <div
          className={`sidebar-tool ${tool === 'sticker' ? 'active' : ''}`}
          onClick={() => setTool('sticker')}
        >
          <div className="sidebar-tool-icon">😊</div>
          <div className="sidebar-tool-text">贴纸</div>
        </div>
        <div
          className={`sidebar-tool ${tool === 'fill' ? 'active' : ''}`}
          onClick={() => setTool('fill')}
        >
          <div className="sidebar-tool-icon">🪣</div>
          <div className="sidebar-tool-text">填充</div>
        </div>
        <div
          className={`sidebar-tool ${tool === 'redact' ? 'active' : ''}`}
          onClick={() => setTool('redact')}
        >
          <div className="sidebar-tool-icon">⬛</div>
          <div className="sidebar-tool-text">遮盖</div>
        </div>
      </div>

      {/* Top Toolbar - 整合所有顶部功能 */}
      <div className="top-toolbar">
        <button
          className="toolbar-btn"
          onClick={undo}
          disabled={historyIndex <= 0}
          title="上一步 (撤销)"
        >
          <div className="toolbar-btn-icon">↶</div>
          <div className="toolbar-btn-text">上一步</div>
        </button>

        <button
          className="toolbar-btn"
          onClick={redo}
          disabled={historyIndex >= history.length - 1}
          title="下一步 (重做)"
        >
          <div className="toolbar-btn-icon">↷</div>
          <div className="toolbar-btn-text">下一步</div>
        </button>

        <div className="toolbar-separator"></div>

        {/* <button className="toolbar-btn" onClick={rotateLeft} title="向左旋转">
          <div className="toolbar-btn-icon">🔄</div>
          <div className="toolbar-btn-text">旋转</div>
        </button>

        <button className="toolbar-btn" onClick={flipHorizontal} title="水平翻转">
          <div className="toolbar-btn-icon">↔️</div>
          <div className="toolbar-btn-text">翻转</div>
        </button> */}
        {/* Done button */}
        <div className="done-button" onClick={exportImage}>
          <div>☀️</div>
          完成
        </div>
        <div className="toolbar-separator"></div>

        <button
          className="toolbar-btn theme-btn"
          onClick={toggleTheme}
          title={`切换到${theme === 'light' ? '深色' : '浅色'}主题`}
        >
          <div className="toolbar-btn-icon">{theme === 'light' ? '🌙' : '☀️'}</div>
          <div className="toolbar-btn-text">主题</div>
        </button>
      </div>




      <div className="canvas-container" style={{ backgroundColor: theme === 'light' ? 'rgba(255, 255, 255, .5)' : 'rgba(0, 0, 0, .5)' }}>
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          onClick={!cropMode ? handleCanvasClick : undefined}
          onMouseDown={cropMode ? handleCropMouseDown : handleMouseDown}
          onMouseMove={cropMode ? handleCropMouseMove : handleMouseMove}
          onMouseUp={cropMode ? handleCropMouseUp : handleMouseUp}
          onMouseLeave={cropMode ? handleCropMouseUp : handleMouseUp}
          style={{
            cursor: cropMode ? (isDraggingCrop || isResizingCrop ? 'move' : 'crosshair') :
              tool === 'draw' ? 'crosshair' :
                tool === 'text' && selectedTextId ? 'move' :
                  tool === 'text' ? 'text' : 'default'
          }}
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
            {/* Dark overlay areas */}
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

            {/* Crop selection area */}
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
              {/* Nine-grid lines */}
              <div className="crop-grid">
                <div className="crop-grid-line vertical" style={{ left: '33.33%' }} />
                <div className="crop-grid-line vertical" style={{ left: '66.66%' }} />
                <div className="crop-grid-line horizontal" style={{ top: '33.33%' }} />
                <div className="crop-grid-line horizontal" style={{ top: '66.66%' }} />
              </div>

              {/* Crop handles */}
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

              {/* Edge handles for better usability */}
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

            {/* Crop controls */}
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

        {currentPath && (
          <svg className="drawing-overlay" width={width} height={height}>
            <path
              d={`M ${currentPath.points.map(p => `${p.x},${p.y}`).join(' L ')}`}
              stroke={currentPath.color}
              strokeWidth={currentPath.width}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="bottom-controls">
        <div className="control-item">
          <div className="control-label">旋转</div>
          <div className="control-wrapper">
            <span className="control-min">-180°</span>
            <input
              type="range"
              className="control-slider"
              min="-180"
              max="180"
              value={transform.rotation}
              onChange={(e) => setTransform(prev => ({ ...prev, rotation: parseInt(e.target.value) }))}
            />
            <span className="control-max">180°</span>
          </div>
          <div className="control-value">{transform.rotation}°</div>
        </div>
        <div className="control-item">
          <div className="control-label">缩放</div>
          <div className="control-wrapper">
            <span className="control-min">0.1x</span>
            <input
              type="range"
              className="control-slider"
              min="0.1"
              max="3"
              step="0.1"
              value={transform.scale}
              onChange={(e) => setTransform(prev => ({ ...prev, scale: parseFloat(e.target.value) }))}
            />
            <span className="control-max">3.0x</span>
          </div>
          <div className="control-value">{transform.scale.toFixed(1)}x</div>
        </div>
      </div>

      {/* Filter Controls Panel */}
      {tool === 'filter' && (
        <div
          className="filter-panel"
          style={{
            left: `${panelPositions.filter.x}px`,
            top: `${panelPositions.filter.y}px`
          }}
        >
          <div
            className="panel-header"
            onClick={() => togglePanel('filter')}
            onMouseDown={(e) => handlePanelMouseDown(e, 'filter')}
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
                    onChange={(e) => updateFilter('brightness', parseInt(e.target.value))}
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
                    onChange={(e) => updateFilter('contrast', parseInt(e.target.value))}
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
                    onChange={(e) => updateFilter('saturate', parseInt(e.target.value))}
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
                    onChange={(e) => updateFilter('blur', parseFloat(e.target.value))}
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
                    onChange={(e) => updateFilter('warmth', parseInt(e.target.value))}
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
                    onChange={(e) => updateFilter('coolness', parseInt(e.target.value))}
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
                    onChange={(e) => updateFilter('vintage', parseInt(e.target.value))}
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
                    onChange={(e) => updateFilter('vibrance', parseInt(e.target.value))}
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
                    onChange={(e) => updateFilter('exposure', parseInt(e.target.value))}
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
                    onChange={(e) => updateFilter('gamma', parseFloat(e.target.value))}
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
                    onChange={(e) => updateFilter('highlights', parseInt(e.target.value))}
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
                    onChange={(e) => updateFilter('shadows', parseInt(e.target.value))}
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
                    onChange={(e) => updateFilter('hueRotate', parseInt(e.target.value))}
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
                    onChange={(e) => updateFilter('sepia', parseInt(e.target.value))}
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
                    onChange={(e) => updateFilter('grayscale', parseInt(e.target.value))}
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
                    onChange={(e) => updateFilter('invert', parseInt(e.target.value))}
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
                    onChange={(e) => updateFilter('opacity', parseInt(e.target.value))}
                  />
                  <span>{filter.opacity}%</span>
                </div>
                <div className="filter-group checkbox-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={filter.dropShadow.enabled}
                      onChange={(e) => updateDropShadow('enabled', e.target.checked)}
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
                          onChange={(e) => updateDropShadow('offsetX', parseInt(e.target.value))}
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
                          onChange={(e) => updateDropShadow('offsetY', parseInt(e.target.value))}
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
                          onChange={(e) => updateDropShadow('blur', parseInt(e.target.value))}
                        />
                        <span>{filter.dropShadow.blur}px</span>
                      </div>
                      <div className="filter-group">
                        <label>阴影颜色</label>
                        <input
                          type="color"
                          value={filter.dropShadow.color}
                          onChange={(e) => updateDropShadow('color', e.target.value)}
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
                      onChange={(e) => updateVignette('enabled', e.target.checked)}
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
                          onChange={(e) => updateVignette('intensity', parseInt(e.target.value))}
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
                          onChange={(e) => updateVignette('size', parseInt(e.target.value))}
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
      )}

      {/* Text Controls Panel */}
      {tool === 'text' && (
        <div
          className="text-panel"
          style={{
            left: `${panelPositions.text.x}px`,
            top: `${panelPositions.text.y}px`
          }}
        >
          <div
            className="panel-header"
            onClick={() => togglePanel('text')}
            onMouseDown={(e) => handlePanelMouseDown(e, 'text')}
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
                        onChange={(e) => updateTextElement({ ...editingText, text: e.target.value })}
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
                        onChange={(e) => updateTextElement({ ...editingText, fontSize: parseInt(e.target.value) })}
                      />
                      <span>{editingText.fontSize}px</span>
                    </div>
                    <div className="text-group">
                      <label>文字颜色</label>
                      <input
                        type="color"
                        value={editingText.color}
                        onChange={(e) => updateTextElement({ ...editingText, color: e.target.value })}
                      />
                    </div>
                    <div className="text-group">
                      <label>字体</label>
                      <select
                        value={editingText.fontFamily}
                        onChange={(e) => updateTextElement({ ...editingText, fontFamily: e.target.value })}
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
                        onChange={(e) => updateTextElement({ ...editingText, alignment: e.target.value as any })}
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
                        onChange={(e) => updateTextElement({ ...editingText, opacity: parseInt(e.target.value) })}
                      />
                      <span>{editingText.opacity}%</span>
                    </div>
                    <div className="text-group checkbox-group">
                      <label>
                        <input
                          type="checkbox"
                          checked={editingText.bold}
                          onChange={(e) => updateTextElement({ ...editingText, bold: e.target.checked })}
                        />
                        粗体
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={editingText.italic}
                          onChange={(e) => updateTextElement({ ...editingText, italic: e.target.checked })}
                        />
                        斜体
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={editingText.underline}
                          onChange={(e) => updateTextElement({ ...editingText, underline: e.target.checked })}
                        />
                        下划线
                      </label>
                    </div>
                    <div className="text-group checkbox-group">
                      <label>
                        <input
                          type="checkbox"
                          checked={editingText.stroke.enabled}
                          onChange={(e) => updateTextElement({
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
                              onChange={(e) => updateTextElement({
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
                              onChange={(e) => updateTextElement({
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
                        onClick={deleteSelectedText}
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
                        onChange={(e) => setTextConfig(prev => ({ ...prev, fontSize: parseInt(e.target.value) }))}
                      />
                      <span>{textConfig.fontSize}px</span>
                    </div>
                    <div className="text-group">
                      <label>文字颜色</label>
                      <input
                        type="color"
                        value={textConfig.color}
                        onChange={(e) => setTextConfig(prev => ({ ...prev, color: e.target.value }))}
                      />
                    </div>
                    <div className="text-group">
                      <label>字体</label>
                      <select
                        value={textConfig.fontFamily}
                        onChange={(e) => setTextConfig(prev => ({ ...prev, fontFamily: e.target.value }))}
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
                          onChange={(e) => setTextConfig(prev => ({ ...prev, bold: e.target.checked }))}
                        />
                        粗体
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={textConfig.italic}
                          onChange={(e) => setTextConfig(prev => ({ ...prev, italic: e.target.checked }))}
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
      )}

      {/* Crop Controls Panel */}
      {tool === 'crop' && (
        <div
          className="crop-panel"
          style={{
            right: `${panelPositions.crop.x}px`,
            top: `${panelPositions.crop.y}px`
          }}
        >
          <div
            className="panel-header"
            onClick={() => togglePanel('crop')}
            onMouseDown={(e) => handlePanelMouseDown(e, 'crop')}
            style={{ cursor: draggingPanel === 'crop' ? 'grabbing' : 'grab' }}
          >
            <h3>裁剪工具</h3>
            <button className="panel-toggle">
              {panelStates.crop ? '▼' : '▶'}
            </button>
          </div>
          <div style={{ padding: '20px' }}>

            {panelStates.crop && (
              <div className="crop-panel-content">
                <div className="crop-controls-panel">
                  <div className="crop-group">
                    <label>裁剪比例</label>
                    <div className="crop-ratio-buttons">
                      <button
                        className={`crop-ratio-btn ${cropAspectRatio === 'free' ? 'active' : ''}`}
                        onClick={() => setCropAspectRatio('free')}
                      >
                        自由
                      </button>
                      <button
                        className={`crop-ratio-btn ${cropAspectRatio === '1:1' ? 'active' : ''}`}
                        onClick={() => setCropAspectRatio('1:1')}
                      >
                        1:1
                      </button>
                      <button
                        className={`crop-ratio-btn ${cropAspectRatio === '4:3' ? 'active' : ''}`}
                        onClick={() => setCropAspectRatio('4:3')}
                      >
                        4:3
                      </button>
                      <button
                        className={`crop-ratio-btn ${cropAspectRatio === '16:9' ? 'active' : ''}`}
                        onClick={() => setCropAspectRatio('16:9')}
                      >
                        16:9
                      </button>
                      <button
                        className={`crop-ratio-btn ${cropAspectRatio === '3:2' ? 'active' : ''}`}
                        onClick={() => setCropAspectRatio('3:2')}
                      >
                        3:2
                      </button>
                    </div>
                  </div>
                  <div className="crop-group">
                    <button
                      className="crop-action-btn"
                      onClick={() => {
                        if (canvasRef.current) {
                          const canvas = canvasRef.current;
                          setCropRect({
                            x: 0,
                            y: 0,
                            width: canvas.width,
                            height: canvas.height
                          });
                        }
                      }}
                    >
                      选择全部
                    </button>
                  </div>
                  <div className="crop-group">
                    <button
                      className="crop-action-btn"
                      onClick={toggleCropMode}
                    >
                      {cropMode ? '退出裁剪模式' : '开始裁剪'}
                    </button>
                  </div>
                </div>
                <p className="tip">点击并拖拽来选择裁剪区域，拖拽控制点来调整大小</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Draw Controls Panel */}
      {tool === 'draw' && (
        <div
          className="draw-panel"
          style={{
            left: `${panelPositions.draw.x}px`,
            top: `${panelPositions.draw.y}px`
          }}
        >
          <div
            className="panel-header"
            onClick={() => togglePanel('draw')}
            onMouseDown={(e) => handlePanelMouseDown(e, 'draw')}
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
                    onChange={(e) => setDrawOperation(e.target.value as any)}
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
                        onChange={(e) => setDrawConfig(prev => ({ ...prev, brushType: e.target.value as any }))}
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
                          onChange={(e) => setDrawConfig(prev => ({ ...prev, shapeType: e.target.value as any }))}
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
                    onChange={(e) => setDrawConfig(prev => ({ ...prev, width: parseInt(e.target.value) }))}
                  />
                  <span>{drawConfig.width}px</span>
                </div>
                <div className="draw-group">
                  <label>画笔颜色</label>
                  <input
                    type="color"
                    value={drawConfig.color}
                    onChange={(e) => setDrawConfig(prev => ({ ...prev, color: e.target.value }))}
                  />
                </div>

                {selectedDrawingId && (
                  <>
                    <div className="draw-group">
                      <label>修改颜色</label>
                      <input
                        type="color"
                        value={drawingPaths.find(p => p.id === selectedDrawingId)?.color || drawConfig.color}
                        onChange={(e) => updateDrawingColor(selectedDrawingId, e.target.value)}
                      />
                    </div>
                    <div className="draw-group">
                      <button
                        onClick={() => deleteSelectedDrawing()}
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
      )}

      {/* History Panel */}
      <div className="history-panel">
        <div className="panel-header" onClick={() => togglePanel('history')}>
          <h3>历史记录</h3>
          <button className="panel-toggle">
            {panelStates.history ? '▼' : '▶'}
          </button>
        </div>
        {panelStates.history && (
          <div className="history-panel-content">
            <div className="history-list">
              {history.map((state, index) => (
                <div
                  key={state.operation.id}
                  className={`history-item ${index === historyIndex ? 'active' : ''}`}
                  onClick={() => {
                    if (index !== historyIndex) {
                      const targetState = history[index];
                      setTransform(targetState.transform);
                      setFilter(targetState.filter);
                      setTextElements(targetState.textElements);
                      setDrawingPaths(targetState.drawingPaths);
                      setLayers(targetState.layers);
                      setHistoryIndex(index);
                    }
                  }}
                >
                  <div className="history-item-icon">
                    {state.operation.type === 'transform' && '🔄'}
                    {state.operation.type === 'filter' && '🎨'}
                    {state.operation.type === 'text' && '📝'}
                    {state.operation.type === 'draw' && '🖊️'}
                    {state.operation.type === 'crop' && '✂️'}
                    {state.operation.type === 'initial' && '📷'}
                  </div>
                  <div className="history-item-info">
                    <div className="history-item-title">{state.operation.description}</div>
                    <div className="history-item-time">
                      {state.operation.timestamp.toLocaleTimeString('zh-CN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit'
                      })}
                    </div>
                  </div>
                  {index === historyIndex && <div className="history-item-current">●</div>}
                </div>
              ))}
            </div>
            {history.length > 1 && (
              <div className="history-actions">
                <button
                  className="history-action-btn"
                  onClick={() => {
                    setHistory([]);
                    setHistoryIndex(-1);
                  }}
                >
                  清空历史记录
                </button>
              </div>
            )}
          </div>
        )}
      </div>

    </div>
  );
};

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