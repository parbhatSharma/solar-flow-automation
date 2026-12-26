import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Sun, Layers, Plus, Trash2, Save, RefreshCw, Box, Compass,
  CheckCircle2, AlertCircle, Eye, Settings, ShieldCheck, Zap
} from 'lucide-react';
import { rooftopApi, type RooftopDesign, type RooftopObstacle, type PlacedPanel } from '../lib/api';
import './RooftopDesignerPage.css';

export function RooftopDesignerPage({ notify }: { notify: (msg: string, kind?: 'success' | 'info' | 'error') => void }) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'layout' | '3d' | 'calculations' | 'saved'>('layout');

  // Design State
  const [designName, setDesignName] = useState('Commercial Rooftop Design A');
  const [selectedDesignId, setSelectedDesignId] = useState<string | null>(null);

  // Roof dimensions (meters)
  const [roofLength, setRoofLength] = useState<number>(15);
  const [roofWidth, setRoofWidth] = useState<number>(10);
  const [roofPitch, setRoofPitch] = useState<number>(15);
  const [roofSetback, setRoofSetback] = useState<number>(0.8);

  // Obstacles
  const [obstacles, setObstacles] = useState<RooftopObstacle[]>([
    { id: 'obs-1', name: 'Chimney', x: 3, y: 2, width: 1.5, height: 1.5 },
    { id: 'obs-2', name: 'AC Unit', x: 9, y: 6, width: 2.0, height: 1.2 }
  ]);
  const [newObsName, setNewObsName] = useState('Skylight');
  const [newObsX, setNewObsX] = useState<number>(6);
  const [newObsY, setNewObsY] = useState<number>(3);
  const [newObsW, setNewObsW] = useState<number>(1.8);
  const [newObsH, setNewObsH] = useState<number>(1.8);

  // Panel Specs (meters, Watts)
  const [panelWattage, setPanelWattage] = useState<number>(550);
  const [panelLength, setPanelLength] = useState<number>(2.27);
  const [panelWidth, setPanelWidth] = useState<number>(1.13);
  const [panelSpacing, setPanelSpacing] = useState<number>(0.05);

  // Placed Panels
  const [placedPanels, setPlacedPanels] = useState<PlacedPanel[]>([]);

  // 3D View rotation angles
  const [rotX, setRotX] = useState<number>(35);
  const [rotY, setRotY] = useState<number>(-45);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvas3DRef = useRef<HTMLCanvasElement | null>(null);
  const isDragging3D = useRef(false);
  const lastMousePos = useRef({ x: 0, y: 0 });

  // Fetch saved designs
  const { data: designsData } = useQuery({
    queryKey: ['rooftop-designs'],
    queryFn: rooftopApi.list,
    staleTime: 30_000
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: designName,
        roof: { length: roofLength, width: roofWidth, pitch: roofPitch, setback: roofSetback },
        obstacles,
        panel: { wattage: panelWattage, length: panelLength, width: panelWidth, spacing: panelSpacing },
        placedPanels,
        metrics: {
          panelCount: placedPanels.length,
          totalKw: Number(((placedPanels.length * panelWattage) / 1000).toFixed(2)),
          estimatedAnnualGenerationKwh: Math.round(((placedPanels.length * panelWattage) / 1000) * 1450)
        }
      };
      if (selectedDesignId) {
        return rooftopApi.update(selectedDesignId, payload);
      }
      return rooftopApi.create(payload);
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['rooftop-designs'] });
      setSelectedDesignId(res.design.id);
      notify('Rooftop design saved successfully to database.', 'success');
    },
    onError: (err: any) => {
      notify(err.message ?? 'Failed to save rooftop design.', 'error');
    }
  });

  // Auto-placement algorithm (no overlaps)
  const handleAutoPlace = useCallback(() => {
    const panels: PlacedPanel[] = [];
    const startX = roofSetback;
    const startY = roofSetback;
    const endX = roofLength - roofSetback;
    const endY = roofWidth - roofSetback;

    const pLen = panelLength;
    const pWid = panelWidth;
    const stepX = pLen + panelSpacing;
    const stepY = pWid + panelSpacing;

    let panelIndex = 1;

    for (let y = startY; y + pWid <= endY; y += stepY) {
      for (let x = startX; x + pLen <= endX; x += stepX) {
        // Check collision with any obstacle
        let hasCollision = false;
        for (const obs of obstacles) {
          // AABB intersection check
          const overlap = !(
            x + pLen <= obs.x ||
            x >= obs.x + obs.width ||
            y + pWid <= obs.y ||
            y >= obs.y + obs.height
          );
          if (overlap) {
            hasCollision = true;
            break;
          }
        }

        if (!hasCollision) {
          panels.push({
            id: `panel-${panelIndex++}`,
            x: Number(x.toFixed(2)),
            y: Number(y.toFixed(2)),
            width: pLen,
            height: pWid
          });
        }
      }
    }

    setPlacedPanels(panels);
    notify(`Auto-placed ${panels.length} solar panels successfully without obstacle overlaps!`, 'success');
  }, [roofLength, roofWidth, roofSetback, panelLength, panelWidth, panelSpacing, obstacles, notify]);

  // Run auto placement on initial mount or parameters change if panels empty
  useEffect(() => {
    if (placedPanels.length === 0 && roofLength > 0 && roofWidth > 0) {
      handleAutoPlace();
    }
  }, [handleAutoPlace, placedPanels.length, roofLength, roofWidth]);

  // Calculations
  const panelCount = placedPanels.length;
  const totalKw = Number(((panelCount * panelWattage) / 1000).toFixed(2));
  const estimatedAnnualGenerationKwh = Math.round(totalKw * 1450); // 1kWp produces ~1450 kWh/year
  const estimatedAnnualSavingsInr = estimatedAnnualGenerationKwh * 9; // ~9 INR per kWh
  const estimatedCo2OffsetTons = Number((estimatedAnnualGenerationKwh * 0.00082).toFixed(1)); // 0.82 kg CO2 per kWh

  // Draw 2D CAD canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    // Scale factor (pixels per meter)
    const scaleX = (width - 80) / roofLength;
    const scaleY = (height - 80) / roofWidth;
    const scale = Math.min(scaleX, scaleY);

    const originX = 40;
    const originY = 40;

    // Draw Roof Background
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.fillRect(originX, originY, roofLength * scale, roofWidth * scale);
    ctx.strokeRect(originX, originY, roofLength * scale, roofWidth * scale);

    // Draw Setback Boundary
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(
      originX + roofSetback * scale,
      originY + roofSetback * scale,
      (roofLength - 2 * roofSetback) * scale,
      (roofWidth - 2 * roofSetback) * scale
    );
    ctx.setLineDash([]);

    // Draw Obstacles
    obstacles.forEach(obs => {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.fillRect(
        originX + obs.x * scale,
        originY + obs.y * scale,
        obs.width * scale,
        obs.height * scale
      );
      ctx.strokeRect(
        originX + obs.x * scale,
        originY + obs.y * scale,
        obs.width * scale,
        obs.height * scale
      );

      ctx.fillStyle = '#991b1b';
      ctx.font = '11px Inter, sans-serif';
      ctx.fillText(obs.name, originX + obs.x * scale + 4, originY + obs.y * scale + 15);
    });

    // Draw Placed Panels
    placedPanels.forEach(panel => {
      ctx.fillStyle = 'rgba(23, 107, 77, 0.85)'; // Solar Green primary
      ctx.strokeStyle = '#0f4c35';
      ctx.lineWidth = 1;
      ctx.fillRect(
        originX + panel.x * scale,
        originY + panel.y * scale,
        panel.width * scale,
        panel.height * scale
      );
      ctx.strokeRect(
        originX + panel.x * scale,
        originY + panel.y * scale,
        panel.width * scale,
        panel.height * scale
      );

      // Grid line on panel
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.beginPath();
      ctx.moveTo(originX + (panel.x + panel.width / 2) * scale, originY + panel.y * scale);
      ctx.lineTo(originX + (panel.x + panel.width / 2) * scale, originY + (panel.y + panel.height) * scale);
      ctx.stroke();
    });

    // Draw scale dimensions info
    ctx.fillStyle = '#475569';
    ctx.font = '12px Inter, sans-serif';
    ctx.fillText(`Roof: ${roofLength}m × ${roofWidth}m (Pitch: ${roofPitch}°)`, originX, originY - 15);
    ctx.fillText(`Panels: ${panelCount} (${totalKw} kW)`, originX + 250, originY - 15);

  }, [roofLength, roofWidth, roofSetback, roofPitch, obstacles, placedPanels, panelCount, totalKw]);

  // Draw 3D Interactive Canvas
  useEffect(() => {
    const canvas = canvas3DRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    ctx.save();
    ctx.translate(width / 2, height / 2 + 50);

    const radX = (rotX * Math.PI) / 180;
    const radY = (rotY * Math.PI) / 180;

    // Simple 3D projection helper
    const project = (x: number, y: number, z: number) => {
      // Center offset
      const cx = x - (roofLength * 0.5);
      const cy = y - (roofWidth * 0.5);
      const cz = z;

      // Rotate Y
      const x1 = cx * Math.cos(radY) + cz * Math.sin(radY);
      const z1 = -cx * Math.sin(radY) + cz * Math.cos(radY);
      const y1 = cy;

      // Rotate X
      const y2 = y1 * Math.cos(radX) - z1 * Math.sin(radX);
      const z2 = y1 * Math.sin(radX) + z1 * Math.cos(radX);
      const x2 = x1;

      const scale = 25;
      return {
        px: x2 * scale,
        py: y2 * scale - (z2 * scale * 0.5)
      };
    };

    // Draw Roof Slab 3D
    const corners = [
      { x: 0, y: 0, z: 0 },
      { x: roofLength, y: 0, z: 0 },
      { x: roofLength, y: roofWidth, z: 0 },
      { x: 0, y: roofWidth, z: 0 }
    ];

    const projectedCorners = corners.map(c => project(c.x, c.y, c.z));

    // Roof top polygon
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    projectedCorners.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt.px, pt.py);
      else ctx.lineTo(pt.px, pt.py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Draw 3D Solar Panels
    placedPanels.forEach(panel => {
      const pTopLeft = project(panel.x, panel.y, 0.2);
      const pTopRight = project(panel.x + panel.width, panel.y, 0.2);
      const pBottomRight = project(panel.x + panel.width, panel.y + panel.height, 0.2);
      const pBottomLeft = project(panel.x, panel.y + panel.height, 0.2);

      ctx.fillStyle = 'rgba(23, 107, 77, 0.9)';
      ctx.strokeStyle = '#0f4c35';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pTopLeft.px, pTopLeft.py);
      ctx.lineTo(pTopRight.px, pTopRight.py);
      ctx.lineTo(pBottomRight.px, pBottomRight.py);
      ctx.lineTo(pBottomLeft.px, pBottomLeft.py);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // Draw Obstacles in 3D
    obstacles.forEach(obs => {
      const oTopLeft = project(obs.x, obs.y, 0.5);
      const oTopRight = project(obs.x + obs.width, obs.y, 0.5);
      const oBottomRight = project(obs.x + obs.width, obs.y + obs.height, 0.5);
      const oBottomLeft = project(obs.x, obs.y + obs.height, 0.5);

      ctx.fillStyle = 'rgba(239, 68, 68, 0.7)';
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(oTopLeft.px, oTopLeft.py);
      ctx.lineTo(oTopRight.px, oTopRight.py);
      ctx.lineTo(oBottomRight.px, oBottomRight.py);
      ctx.lineTo(oBottomLeft.px, oBottomLeft.py);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    ctx.restore();
  }, [roofLength, roofWidth, rotX, rotY, placedPanels, obstacles]);

  // Mouse drag handlers for 3D rotation
  const handleMouseDown3D = (e: React.MouseEvent) => {
    isDragging3D.current = true;
    lastMousePos.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove3D = (e: React.MouseEvent) => {
    if (!isDragging3D.current) return;
    const dx = e.clientX - lastMousePos.current.x;
    const dy = e.clientY - lastMousePos.current.y;
    setRotY(prev => prev + dx * 0.5);
    setRotX(prev => Math.max(5, Math.min(85, prev - dy * 0.5)));
    lastMousePos.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseUp3D = () => {
    isDragging3D.current = false;
  };

  const handleAddObstacle = () => {
    if (!newObsName.trim()) return;
    const obs: RooftopObstacle = {
      id: `obs-${Date.now()}`,
      name: newObsName.trim(),
      x: newObsX,
      y: newObsY,
      width: newObsW,
      height: newObsH
    };
    setObstacles([...obstacles, obs]);
    setNewObsName('Skylight');
    notify(`Added obstacle: ${obs.name}`, 'success');
  };

  const handleRemoveObstacle = (id: string) => {
    setObstacles(obstacles.filter(o => o.id !== id));
    notify('Obstacle removed.', 'info');
  };

  const handleLoadDesign = (design: RooftopDesign) => {
    setSelectedDesignId(design.id);
    setDesignName(design.name);
    setRoofLength(design.roof.length);
    setRoofWidth(design.roof.width);
    setRoofPitch(design.roof.pitch);
    setRoofSetback(design.roof.setback);
    setObstacles(design.obstacles);
    setPanelWattage(design.panel.wattage);
    setPanelLength(design.panel.length);
    setPanelWidth(design.panel.width);
    setPanelSpacing(design.panel.spacing);
    setPlacedPanels(design.placedPanels);
    setActiveTab('layout');
    notify(`Loaded design: ${design.name}`, 'success');
  };

  return (
    <div className="rooftop-designer-container">
      <div className="rooftop-header">
        <div className="rooftop-title-area">
          <div className="rooftop-badge"><ShieldCheck size={16} /> Super Admin Only</div>
          <h1>ARKA 360™ Pro Rooftop CAD & Solar Designer</h1>
          <p>Design precision roof layouts, configure setbacks, avoid obstacles, and simulate 3D solar arrays.</p>
        </div>
        <div className="rooftop-actions">
          <input
            type="text"
            value={designName}
            onChange={e => setDesignName(e.target.value)}
            className="design-name-input"
            placeholder="Design Name"
          />
          <button className="btn btn-secondary" onClick={handleAutoPlace}>
            <RefreshCw size={16} /> Auto-Place Panels
          </button>
          <button className="btn btn-primary" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            <Save size={16} /> {saveMutation.isPending ? 'Saving...' : 'Save Design'}
          </button>
        </div>
      </div>

      <div className="rooftop-tabs">
        <button className={`rooftop-tab ${activeTab === 'layout' ? 'active' : ''}`} onClick={() => setActiveTab('layout')}>
          <Layers size={16} /> 2D CAD Layout & Obstacles
        </button>
        <button className={`rooftop-tab ${activeTab === '3d' ? 'active' : ''}`} onClick={() => setActiveTab('3d')}>
          <Box size={16} /> Interactive 3D Model
        </button>
        <button className={`rooftop-tab ${activeTab === 'calculations' ? 'active' : ''}`} onClick={() => setActiveTab('calculations')}>
          <Sun size={16} /> Calculations & Capacity ({panelCount} panels / {totalKw} kW)
        </button>
        <button className={`rooftop-tab ${activeTab === 'saved' ? 'active' : ''}`} onClick={() => setActiveTab('saved')}>
          <Compass size={16} /> Saved Designs ({designsData?.designs?.length ?? 0})
        </button>
      </div>

      <div className="rooftop-content">
        {activeTab === 'layout' && (
          <div className="rooftop-layout-grid">
            <div className="rooftop-sidebar-controls">
              <div className="control-card">
                <h3><Settings size={16} /> Roof Dimensions</h3>
                <div className="input-group">
                  <label>Length (m): <b>{roofLength}m</b></label>
                  <input type="range" min="5" max="50" step="1" value={roofLength} onChange={e => setRoofLength(Number(e.target.value))} />
                </div>
                <div className="input-group">
                  <label>Width (m): <b>{roofWidth}m</b></label>
                  <input type="range" min="5" max="50" step="1" value={roofWidth} onChange={e => setRoofWidth(Number(e.target.value))} />
                </div>
                <div className="input-group">
                  <label>Roof Pitch (°): <b>{roofPitch}°</b></label>
                  <input type="range" min="0" max="45" step="1" value={roofPitch} onChange={e => setRoofPitch(Number(e.target.value))} />
                </div>
                <div className="input-group">
                  <label>Setback / Margin (m): <b>{roofSetback}m</b></label>
                  <input type="range" min="0.2" max="2.0" step="0.1" value={roofSetback} onChange={e => setRoofSetback(Number(e.target.value))} />
                </div>
              </div>

              <div className="control-card">
                <h3><Settings size={16} /> Solar Panel Specs</h3>
                <div className="input-group">
                  <label>Panel Wattage (W):</label>
                  <select value={panelWattage} onChange={e => setPanelWattage(Number(e.target.value))}>
                    <option value={400}>400W Mono Perc</option>
                    <option value={500}>500W High Efficiency</option>
                    <option value={550}>550W Bifacial</option>
                    <option value={600}>600W Ultra Commercial</option>
                  </select>
                </div>
                <div className="input-row">
                  <div className="input-group">
                    <label>Length (m):</label>
                    <input type="number" step="0.01" value={panelLength} onChange={e => setPanelLength(Number(e.target.value))} />
                  </div>
                  <div className="input-group">
                    <label>Width (m):</label>
                    <input type="number" step="0.01" value={panelWidth} onChange={e => setPanelWidth(Number(e.target.value))} />
                  </div>
                </div>
              </div>

              <div className="control-card">
                <h3><AlertCircle size={16} /> Roof Obstacles ({obstacles.length})</h3>
                <div className="obstacle-list">
                  {obstacles.map(obs => (
                    <div key={obs.id} className="obstacle-item">
                      <span><b>{obs.name}</b> ({obs.width}m × {obs.height}m at {obs.x}, {obs.y})</span>
                      <button className="icon-btn-danger" onClick={() => handleRemoveObstacle(obs.id)}><Trash2 size={14} /></button>
                    </div>
                  ))}
                </div>
                <div className="add-obstacle-form">
                  <input type="text" placeholder="Name (e.g. Chimney)" value={newObsName} onChange={e => setNewObsName(e.target.value)} />
                  <div className="input-row">
                    <input type="number" placeholder="X" value={newObsX} onChange={e => setNewObsX(Number(e.target.value))} />
                    <input type="number" placeholder="Y" value={newObsY} onChange={e => setNewObsY(Number(e.target.value))} />
                    <input type="number" placeholder="W" value={newObsW} onChange={e => setNewObsW(Number(e.target.value))} />
                    <input type="number" placeholder="H" value={newObsH} onChange={e => setNewObsH(Number(e.target.value))} />
                  </div>
                  <button className="btn btn-sm btn-secondary w-full mt-2" onClick={handleAddObstacle}>
                    <Plus size={14} /> Add Obstacle
                  </button>
                </div>
              </div>
            </div>

            <div className="rooftop-canvas-area">
              <div className="canvas-toolbar">
                <span><b>2D CAD View</b> — Drag or adjust parameters to recalculate non-overlapping panels</span>
                <div className="canvas-stats-badge">
                  <span><b>{panelCount}</b> Panels</span>
                  <span><b>{totalKw} kW</b> Capacity</span>
                </div>
              </div>
              <div className="canvas-wrapper">
                <canvas ref={canvasRef} width={800} height={550} />
              </div>
            </div>
          </div>
        )}

        {activeTab === '3d' && (
          <div className="rooftop-3d-container">
            <div className="canvas-toolbar">
              <span><b>Interactive 3D Model</b> — Click and drag to rotate view in 3D space</span>
              <div className="view-controls">
                <button className="btn btn-sm btn-secondary" onClick={() => { setRotX(35); setRotY(-45); }}>Reset View</button>
              </div>
            </div>
            <div className="canvas-wrapper-3d" onMouseDown={handleMouseDown3D} onMouseMove={handleMouseMove3D} onMouseUp={handleMouseUp3D} onMouseLeave={handleMouseUp3D}>
              <canvas ref={canvas3DRef} width={900} height={600} />
              <div className="view-3d-hint">💡 Click & drag anywhere to rotate 3D rooftop model</div>
            </div>
          </div>
        )}

        {activeTab === 'calculations' && (
          <div className="rooftop-calc-container">
            <div className="calc-summary-grid">
              <div className="calc-card">
                <div className="calc-icon green"><Sun size={24} /></div>
                <div>
                  <span className="calc-label">Total Solar Panels</span>
                  <h2>{panelCount} Modules</h2>
                  <small>{panelWattage}W each ({panelLength}m × {panelWidth}m)</small>
                </div>
              </div>
              <div className="calc-card">
                <div className="calc-icon blue"><Zap size={24} /></div>
                <div>
                  <span className="calc-label">Total System Capacity</span>
                  <h2>{totalKw} kWp</h2>
                  <small>Zero overlap guaranteed</small>
                </div>
              </div>
              <div className="calc-card">
                <div className="calc-icon amber"><CheckCircle2 size={24} /></div>
                <div>
                  <span className="calc-label">Est. Annual Generation</span>
                  <h2>{estimatedAnnualGenerationKwh.toLocaleString()} kWh</h2>
                  <small>Based on 1,450 kWh/kWp yield</small>
                </div>
              </div>
              <div className="calc-card">
                <div className="calc-icon green"><CheckCircle2 size={24} /></div>
                <div>
                  <span className="calc-label">Est. Annual Savings</span>
                  <h2>₹{estimatedAnnualSavingsInr.toLocaleString()}</h2>
                  <small>At ₹9/kWh electricity rate</small>
                </div>
              </div>
            </div>

            <div className="calc-details-card">
              <h3>Environmental & Financial Impact Summary</h3>
              <div className="impact-row">
                <span><b>Carbon Offset:</b></span>
                <span>{estimatedCo2OffsetTons} metric tons of CO₂ per year (Equivalent to planting ~{Math.round(estimatedCo2OffsetTons * 45)} trees)</span>
              </div>
              <div className="impact-row">
                <span><b>Roof Utilization:</b></span>
                <span>{Math.round((panelCount * panelLength * panelWidth) / (roofLength * roofWidth) * 100)}% of total roof area utilized</span>
              </div>
              <div className="impact-row">
                <span><b>Obstacle Clearance:</b></span>
                <span>{obstacles.length} obstacles successfully avoided with {roofSetback}m perimeter setback</span>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'saved' && (
          <div className="rooftop-saved-container">
            <h3>Saved Rooftop Designs ({designsData?.designs?.length ?? 0})</h3>
            <div className="saved-designs-grid">
              {designsData?.designs?.map(d => (
                <div key={d.id} className="saved-design-card">
                  <div className="saved-header">
                    <h4>{d.name}</h4>
                    <span className="badge-green">{d.metrics.totalKw} kW</span>
                  </div>
                  <p>Roof: {d.roof.length}m × {d.roof.width}m · {d.metrics.panelCount} Panels</p>
                  <p className="saved-date">Updated: {new Date(d.updatedAt ?? Date.now()).toLocaleDateString()}</p>
                  <div className="saved-actions">
                    <button className="btn btn-sm btn-primary" onClick={() => handleLoadDesign(d)}>
                      <Eye size={14} /> Load Design
                    </button>
                    <button className="btn btn-sm btn-danger" onClick={async () => {
                      await rooftopApi.delete(d.id);
                      queryClient.invalidateQueries({ queryKey: ['rooftop-designs'] });
                      notify('Design deleted.', 'info');
                    }}>
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </div>
              ))}
              {(!designsData?.designs || designsData.designs.length === 0) && (
                <div className="empty-state">
                  <Compass size={48} />
                  <p>No saved rooftop designs yet. Create one and click Save Design!</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
