import React, { useState, useRef, useEffect } from "react";
import {
  Layout,
  Image as ImageIcon,
  Settings,
  X,
  Plus,
  Layers,
  Palette,
  Type,
  Bold,
  Underline,
  Download,
} from "lucide-react";

// --- 常量 ---
const DEFAULT_CANVAS_WIDTH = 1200;
const DEFAULT_CANVAS_HEIGHT = 900;

// 默认区域
const DEFAULT_ZONES = {
  model: { x: 0, y: 0, w: 600, h: 900 },
  items: { x: 650, y: 150, w: 500, h: 700 },
};

const BRAND_COLORS = [
  { name: "Classic Black", value: "#000000" },
  { name: "Elegant Gray", value: "#666666" },
  { name: "Pure White", value: "#FFFFFF" },
  { name: "ELLASSAY Red", value: "#C41E3A" },
];

export default function App() {
  // --- 关键修复：自动注入 Tailwind CSS 样式引擎 ---
  useEffect(() => {
    // 检查是否已经加载了 Tailwind
    if (!document.getElementById("tailwind-cdn")) {
      const script = document.createElement("script");
      script.id = "tailwind-cdn";
      script.src = "https://cdn.tailwindcss.com";
      document.head.appendChild(script);
    }
  }, []);

  // --- 状态管理 ---
  const [template, setTemplate] = useState(null);
  const [modelImg, setModelImg] = useState(null);
  const [itemImages, setItemImages] = useState([]);

  // 文字状态
  const [textConfig, setTextConfig] = useState({
    content: "",
    isBold: false,
    isUnderline: false,
    color: "#000000",
    fontSize: 24,
  });

  const [zones, setZones] = useState(DEFAULT_ZONES);
  const [mode, setMode] = useState("preview");
  const [activeZone, setActiveZone] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [initialRect, setInitialRect] = useState({ x: 0, y: 0, w: 0, h: 0 });

  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  // --- 处理上传 ---
  const handleImageUpload = (e, type) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files);
      files.forEach((file) => {
        const url = URL.createObjectURL(file);
        const asset = {
          id: Math.random().toString(36).substr(2, 9),
          url,
          file,
        };
        if (type === "template") setTemplate(asset);
        else if (type === "model") setModelImg(asset);
        else setItemImages((prev) => [...prev, asset]);
      });
    }
  };

  const removeImage = (id) => {
    setItemImages((prev) => prev.filter((img) => img.id !== id));
  };

  // --- 绘制画布 ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const loadImages = async () => {
      const loadImg = (url) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = url;
        });

      try {
        // 1. 绘制背景
        if (template) {
          const tmplImg = await loadImg(template.url);
          ctx.drawImage(tmplImg, 0, 0, canvas.width, canvas.height);
        } else {
          // 时尚黑底空状态
          ctx.fillStyle = "#111111";
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          // 极简线条装饰
          ctx.strokeStyle = "#333333";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(canvas.width * 0.33, 0);
          ctx.lineTo(canvas.width * 0.33, canvas.height);
          ctx.moveTo(canvas.width * 0.66, 0);
          ctx.lineTo(canvas.width * 0.66, canvas.height);
          ctx.stroke();

          ctx.strokeStyle = "#444444";
          ctx.setLineDash([1, 10]);
          ctx.strokeRect(
            zones.model.x,
            zones.model.y,
            zones.model.w,
            zones.model.h
          );
          ctx.strokeRect(
            zones.items.x,
            zones.items.y,
            zones.items.w,
            zones.items.h
          );
          ctx.setLineDash([]);

          ctx.fillStyle = "#ffffff";
          ctx.font = '100 80px "Didot", "Times New Roman", serif';
          ctx.textAlign = "center";
          ctx.letterSpacing = "12px";
          ctx.fillText("ELLASSAY", canvas.width / 2, canvas.height / 2);

          ctx.fillStyle = "#666666";
          ctx.font = '300 16px "PingFang SC", sans-serif';
          ctx.letterSpacing = "4px";
          ctx.fillText(
            "歌力思魔术盘",
            canvas.width / 2,
            canvas.height / 2 + 50
          );
        }

        // 2. 绘制模特 (Cover模式)
        if (modelImg) {
          const mImg = await loadImg(modelImg.url);
          const z = zones.model;
          const ratio = Math.max(z.w / mImg.width, z.h / mImg.height);
          const centerShift_x = (z.w - mImg.width * ratio) / 2;
          const centerShift_y = (z.h - mImg.height * ratio) / 2;

          ctx.save();
          ctx.beginPath();
          ctx.rect(z.x, z.y, z.w, z.h);
          ctx.clip();
          ctx.drawImage(
            mImg,
            0,
            0,
            mImg.width,
            mImg.height,
            z.x + centerShift_x,
            z.y + centerShift_y,
            mImg.width * ratio,
            mImg.height * ratio
          );
          ctx.restore();
        }

        // --- 核心逻辑：右侧商品区布局计算 (图片 + 文字) ---
        const z = zones.items;

        let textLines = [];
        let textBlockHeight = 0;
        const lineHeight = textConfig.fontSize * 1.5;

        if (textConfig.content.trim()) {
          ctx.font = `${textConfig.isBold ? "bold" : "normal"} ${
            textConfig.fontSize
          }px "PingFang SC", "Microsoft YaHei", sans-serif`;

          const paragraphs = textConfig.content.split("\n");
          paragraphs.forEach((paragraph) => {
            const chars = paragraph.split("");
            let tempLine = "";
            for (let n = 0; n < chars.length; n++) {
              const testLine = tempLine + chars[n];
              const metrics = ctx.measureText(testLine);
              const testWidth = metrics.width;
              if (testWidth > z.w && n > 0) {
                textLines.push(tempLine);
                tempLine = chars[n];
              } else {
                tempLine = testLine;
              }
            }
            textLines.push(tempLine);
          });
          textLines = textLines.filter((l) => l.length > 0 || l === " ");
          if (textLines.length > 0) {
            textBlockHeight = textLines.length * lineHeight + 40; // 增加间距
          }
        }

        const imageAreaHeight = z.h - textBlockHeight;

        // 3. 绘制商品
        if (itemImages.length > 0 && imageAreaHeight > 50) {
          const padding = 20; // 增加间距
          const itemHeight =
            (imageAreaHeight - (itemImages.length - 1) * padding) /
            itemImages.length;
          const scaleFactor = 0.8; // 稍微调大一点

          for (let i = 0; i < itemImages.length; i++) {
            const item = itemImages[i];
            const iImg = await loadImg(item.url);

            const currentY = z.y + i * (itemHeight + padding);

            const hRatio = (itemHeight * scaleFactor) / iImg.height;
            const wRatio = (z.w * scaleFactor) / iImg.width;
            const ratio = Math.min(hRatio, wRatio);

            const finalW = iImg.width * ratio;
            const finalH = iImg.height * ratio;

            const offsetX = (z.w - finalW) / 2;
            const offsetY = (itemHeight - finalH) / 2;

            ctx.drawImage(
              iImg,
              z.x + offsetX,
              currentY + offsetY,
              finalW,
              finalH
            );
          }
        }

        // 4. 绘制文字
        if (textLines.length > 0) {
          const textStartY = z.y + imageAreaHeight + 20;

          ctx.fillStyle = textConfig.color;
          ctx.font = `${textConfig.isBold ? "bold" : "normal"} ${
            textConfig.fontSize
          }px "PingFang SC", "Microsoft YaHei", sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";

          textLines.forEach((line, index) => {
            const lineY = textStartY + index * lineHeight + lineHeight / 2;
            const centerX = z.x + z.w / 2;
            ctx.fillText(line, centerX, lineY);

            if (textConfig.isUnderline) {
              const metrics = ctx.measureText(line);
              const lineWidth = metrics.width;
              const lineX = centerX - lineWidth / 2;
              const underlineY = lineY + textConfig.fontSize / 2 + 4;

              ctx.beginPath();
              ctx.moveTo(lineX, underlineY);
              ctx.lineTo(lineX + lineWidth, underlineY);
              ctx.strokeStyle = textConfig.color;
              ctx.lineWidth = 1;
              ctx.stroke();
            }
          });
        }

        // 编辑模式高亮
        if (mode === "edit_zones") {
          const drawZone = (rect, label, color) => {
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
            ctx.fillStyle = color + "20"; // 20% opacity
            ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

            // Label
            ctx.fillStyle = color;
            ctx.font = 'bold 12px "PingFang SC", sans-serif';
            ctx.setLineDash([]);
            ctx.fillText(label, rect.x + 20, rect.y + 30);
          };

          drawZone(zones.model, "模特区域", "#3b82f6");
          drawZone(zones.items, "商品 + 文字区域", "#f97316");
        }
      } catch (err) {
        console.error("Error rendering canvas", err);
      }
    };
    loadImages();
  }, [template, modelImg, itemImages, zones, mode, textConfig]);

  // --- 交互逻辑 ---
  const handleMouseDown = (e, type) => {
    if (mode !== "edit_zones") return;
    e.stopPropagation();
    e.preventDefault();
    setActiveZone(type);
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    setInitialRect({ ...zones[type] });
  };

  const handleMouseMove = (e) => {
    if (!isDragging || !activeZone || !containerRef.current) return;
    const containerRect = containerRef.current.getBoundingClientRect();
    const scaleX = DEFAULT_CANVAS_WIDTH / containerRect.width;
    const scaleY = DEFAULT_CANVAS_HEIGHT / containerRect.height;
    const deltaX = (e.clientX - dragStart.x) * scaleX;
    const deltaY = (e.clientY - dragStart.y) * scaleY;

    setZones((prev) => ({
      ...prev,
      [activeZone]: {
        ...prev[activeZone],
        x: initialRect.x + deltaX,
        y: initialRect.y + deltaY,
      },
    }));
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setActiveZone(null);
  };

  const downloadImage = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const link = document.createElement("a");
      link.download = `ELLASSAY-MAGIC-DISK-${Date.now()}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    }
  };

  return (
    <div className="flex h-screen bg-white text-slate-900 font-sans overflow-hidden selection:bg-black selection:text-white">
      {/* 侧边栏：极简黑白高定风格 */}
      <div className="w-80 bg-white flex flex-col z-20 border-r border-gray-100 relative shadow-xl">
        {/* 顶部 Branding */}
        <div className="pt-10 pb-6 px-8 text-center border-b border-gray-50">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 bg-black text-white flex items-center justify-center rounded-sm">
              <Palette strokeWidth={1.5} className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-serif tracking-[0.2em] font-bold text-black">
                ELLASSAY
              </h1>
              <p className="text-[12px] uppercase tracking-[0.1em] text-gray-400 mt-1 font-bold">
                歌力思魔术盘
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-8 scrollbar-hide">
          {/* 1. 模版背景 (极简卡片) */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[12px] font-bold text-gray-900 flex items-center gap-2">
                <Layout className="w-3 h-3" /> 画布背景
              </h3>
              {template && (
                <button
                  onClick={() => setTemplate(null)}
                  className="text-[10px] text-red-500 hover:text-red-700 hover:underline"
                >
                  清除
                </button>
              )}
            </div>

            <label className="group relative block w-full aspect-[16/9] bg-gray-50 cursor-pointer overflow-hidden border border-transparent hover:border-black transition-all duration-500">
              {template ? (
                <img
                  src={template.url}
                  className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-700"
                  alt="bg"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <div className="w-8 h-[1px] bg-gray-300 group-hover:bg-black transition-colors mb-2"></div>
                  <div className="h-8 w-[1px] bg-gray-300 group-hover:bg-black transition-colors absolute"></div>
                  <span className="mt-8 text-[10px] tracking-widest text-gray-400 group-hover:text-black transition-colors font-bold">
                    点击上传背景模版
                  </span>
                </div>
              )}
              {/* 强制隐藏 Input，防止样式未加载时显示 */}
              <input
                type="file"
                style={{ display: "none" }}
                accept="image/*"
                onChange={(e) => handleImageUpload(e, "template")}
              />
            </label>
          </section>

          {/* 2. 区域调整 (细线按钮) */}
          <section>
            <button
              onClick={() =>
                setMode(mode === "preview" ? "edit_zones" : "preview")
              }
              className={`w-full py-3 border text-[11px] font-bold tracking-[0.1em] flex items-center justify-center gap-2 transition-all duration-300 ${
                mode === "edit_zones"
                  ? "bg-black text-white border-black"
                  : "bg-white text-black border-gray-200 hover:border-black"
              }`}
            >
              <Settings className="w-3 h-3" />
              {mode === "edit_zones" ? "完成区域调整" : "调整区域布局"}
            </button>
          </section>

          {/* 3. 模特图 (圆形/方形头像列表) */}
          <section>
            <h3 className="text-[12px] font-bold text-gray-900 mb-3 flex items-center gap-2">
              <ImageIcon className="w-3 h-3" /> 模特主图
            </h3>
            {!modelImg ? (
              <label className="w-full h-12 border border-gray-200 hover:border-black cursor-pointer flex items-center justify-center gap-2 group transition-all">
                <Plus className="w-3 h-3 text-gray-400 group-hover:text-black" />
                <span className="text-[10px] tracking-wider text-gray-400 group-hover:text-black font-bold">
                  添加模特
                </span>
                <input
                  type="file"
                  style={{ display: "none" }}
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, "model")}
                />
              </label>
            ) : (
              <div className="flex items-center justify-between p-2 bg-gray-50 border border-gray-100 group">
                <div className="flex items-center gap-3">
                  <img
                    src={modelImg.url}
                    className="w-8 h-8 object-cover grayscale"
                    alt="model"
                  />
                  <span className="text-[10px] text-gray-500 truncate w-32">
                    {modelImg.file.name}
                  </span>
                </div>
                <button
                  onClick={() => setModelImg(null)}
                  className="text-gray-300 hover:text-black transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </section>

          {/* 4. 款式图 (列表) */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[12px] font-bold text-gray-900 flex items-center gap-2">
                <Layers className="w-3 h-3" /> 款式细节图
              </h3>
              <label className="cursor-pointer">
                <Plus className="w-3 h-3 hover:scale-110 transition-transform" />
                <input
                  type="file"
                  style={{ display: "none" }}
                  multiple
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, "items")}
                />
              </label>
            </div>

            <div className="space-y-1">
              {itemImages.length === 0 && (
                <div className="text-[10px] text-gray-300 italic py-2">
                  暂无已选款式图
                </div>
              )}
              {itemImages.map((img) => (
                <div
                  key={img.id}
                  className="flex items-center justify-between p-2 hover:bg-gray-50 border-b border-transparent hover:border-gray-100 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={img.url}
                      className="w-6 h-6 object-cover grayscale group-hover:grayscale-0"
                      alt="Item"
                    />
                    <span className="text-[10px] text-gray-500 truncate w-32">
                      {img.file.name}
                    </span>
                  </div>
                  <button
                    onClick={() => removeImage(img.id)}
                    className="text-gray-300 hover:text-black"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* 5. 文字排版 (极简输入框) */}
          <section className="pt-4 border-t border-gray-50">
            <h3 className="text-[12px] font-bold text-gray-900 mb-3 flex items-center gap-2">
              <Type className="w-3 h-3" /> 文字排版
            </h3>

            <div className="flex items-center gap-1 mb-3">
              <button
                onClick={() =>
                  setTextConfig((p) => ({ ...p, isBold: !p.isBold }))
                }
                className={`w-7 h-7 flex items-center justify-center border ${
                  textConfig.isBold
                    ? "bg-black text-white border-black"
                    : "bg-white text-gray-400 border-gray-200"
                }`}
              >
                <Bold className="w-3 h-3" />
              </button>
              <button
                onClick={() =>
                  setTextConfig((p) => ({ ...p, isUnderline: !p.isUnderline }))
                }
                className={`w-7 h-7 flex items-center justify-center border ${
                  textConfig.isUnderline
                    ? "bg-black text-white border-black"
                    : "bg-white text-gray-400 border-gray-200"
                }`}
              >
                <Underline className="w-3 h-3" />
              </button>
              <div className="h-4 w-[1px] bg-gray-200 mx-2"></div>
              {BRAND_COLORS.map((c) => (
                <button
                  key={c.name}
                  onClick={() =>
                    setTextConfig((p) => ({ ...p, color: c.value }))
                  }
                  className={`w-4 h-4 rounded-full border border-gray-200 hover:scale-110 transition-transform ${
                    textConfig.color === c.value
                      ? "ring-1 ring-offset-2 ring-black"
                      : ""
                  }`}
                  style={{ backgroundColor: c.value }}
                  title={c.name}
                />
              ))}
            </div>

            <textarea
              className="w-full bg-gray-50 border-none p-3 text-xs font-serif focus:ring-1 focus:ring-black outline-none resize-none placeholder-gray-300"
              rows={4}
              placeholder="在此输入排版文字 (支持换行)..."
              value={textConfig.content}
              onChange={(e) =>
                setTextConfig((p) => ({ ...p, content: e.target.value }))
              }
            />
          </section>
        </div>

        {/* 底部按钮 (大黑块) */}
        <div className="p-0 sticky bottom-0 z-10">
          <button
            onClick={downloadImage}
            disabled={!template}
            className={`w-full py-5 text-[11px] font-bold tracking-[0.2em] flex items-center justify-center gap-3 transition-colors ${
              template
                ? "bg-black text-white hover:bg-gray-800"
                : "bg-gray-100 text-gray-400 cursor-not-allowed"
            }`}
          >
            <Download className="w-3 h-3" /> 生成并下载成品图
          </button>
        </div>
      </div>

      {/* 右侧画布区域 (深色背景衬托) */}
      <div className="flex-1 bg-[#0a0a0a] flex items-center justify-center p-8 overflow-hidden relative">
        <div
          ref={containerRef}
          className="relative shadow-2xl bg-[#1a1a1a] select-none"
          style={{
            width: "100%",
            maxWidth: `${DEFAULT_CANVAS_WIDTH}px`,
            aspectRatio: `${DEFAULT_CANVAS_WIDTH}/${DEFAULT_CANVAS_HEIGHT}`,
            boxShadow: "0 0 80px rgba(0,0,0,0.6)",
          }}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <canvas
            ref={canvasRef}
            width={DEFAULT_CANVAS_WIDTH}
            height={DEFAULT_CANVAS_HEIGHT}
            className="w-full h-full block"
          />

          {mode === "edit_zones" && (
            <div className="absolute inset-0 z-20 pointer-events-none">
              <div className="absolute inset-0 pointer-events-auto bg-black/20">
                {/* Model Handle */}
                <div
                  className="absolute border border-blue-400/50 bg-blue-500/10 cursor-move flex items-center justify-center group pointer-events-auto hover:bg-blue-500/20 transition-colors"
                  style={{
                    left: `${(zones.model.x / DEFAULT_CANVAS_WIDTH) * 100}%`,
                    top: `${(zones.model.y / DEFAULT_CANVAS_HEIGHT) * 100}%`,
                    width: `${(zones.model.w / DEFAULT_CANVAS_WIDTH) * 100}%`,
                    height: `${(zones.model.h / DEFAULT_CANVAS_HEIGHT) * 100}%`,
                  }}
                  onMouseDown={(e) => handleMouseDown(e, "model")}
                ></div>

                {/* Item Handle */}
                <div
                  className="absolute border border-orange-400/50 bg-orange-500/10 cursor-move flex items-center justify-center group pointer-events-auto hover:bg-orange-500/20 transition-colors"
                  style={{
                    left: `${(zones.items.x / DEFAULT_CANVAS_WIDTH) * 100}%`,
                    top: `${(zones.items.y / DEFAULT_CANVAS_HEIGHT) * 100}%`,
                    width: `${(zones.items.w / DEFAULT_CANVAS_WIDTH) * 100}%`,
                    height: `${(zones.items.h / DEFAULT_CANVAS_HEIGHT) * 100}%`,
                  }}
                  onMouseDown={(e) => handleMouseDown(e, "items")}
                ></div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
