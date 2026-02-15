import { useEffect, useRef } from "react";
import { select, type Selection } from "d3-selection";
import { scaleLinear, type ScaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { useTime } from '@/contexts/TimeContext';

interface OrbitalGraphProps {
  period: number;
  numPeriods: number;
  isRunning?: boolean;
  color?: string;
}

export default function OrbitalGraph({
  period,
  numPeriods,
  isRunning = true,
  color = '#E0F7FA',
}: OrbitalGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  // Refs to the D3 selections we need to update each frame
  const waveBallRef = useRef<Selection<SVGGElement, unknown, null, undefined>>();
  const orbitBallRef = useRef<Selection<SVGGElement, unknown, null, undefined>>();
  const scalesRef = useRef<{ xScale: ScaleLinear<number, number>; yScale: ScaleLinear<number, number> }>();
  const orbitGeomRef = useRef<{ centerX: number; centerY: number; radius: number }>();

  const { subscribe } = useTime();

  // Build static SVG elements — only re-runs when period/numPeriods/color change
  useEffect(() => {
    if (!svgRef.current || !isRunning) return;

    const width = 300;
    const height = 60;
    const margin = { top: 10, right: 10, bottom: 10, left: 120 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    // Clear previous content
    select(svgRef.current).selectAll("*").remove();

    const svg = select(svgRef.current)
      .attr("viewBox", `0 0 ${width} ${height}`)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Create scales and store them for animation
    const xScale = scaleLinear()
      .domain([0, numPeriods * 2 * Math.PI])
      .range([0, innerWidth]);

    const yScale = scaleLinear().domain([-1, 1]).range([innerHeight, 0]);

    scalesRef.current = { xScale, yScale };

    // Create defs
    const defs = svg.append("defs");

    // Arrow markers
    defs
      .append("marker")
      .attr("id", `arrow-left-${period}`)
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 0)
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M 10,-5 L 0,0 L 10,5")
      .attr("fill", "rgba(255, 255, 255, 0.5)");

    defs
      .append("marker")
      .attr("id", `arrow-right-${period}`)
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 10)
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M 0,-5 L 10,0 L 0,5")
      .attr("fill", "rgba(255, 255, 255, 0.5)");

    // Ball gradient
    const ballGradient = defs
      .append("radialGradient")
      .attr("id", `ballGradient-${period}`)
      .attr("gradientUnits", "objectBoundingBox")
      .attr("cx", "0.5")
      .attr("cy", "0.5")
      .attr("r", "0.6");

    ballGradient.append("stop").attr("offset", "0%").attr("stop-color", color).attr("stop-opacity", "1");
    ballGradient.append("stop").attr("offset", "60%").attr("stop-color", color).attr("stop-opacity", "0.9");
    ballGradient.append("stop").attr("offset", "100%").attr("stop-color", color).attr("stop-opacity", "0.3");

    // Small orbit visualization on the left
    const orbitRadius = 12;
    const orbitCenterX = -80;
    const orbitCenterY = innerHeight / 2;
    orbitGeomRef.current = { centerX: orbitCenterX, centerY: orbitCenterY, radius: orbitRadius };

    // Draw orbit path
    svg.append("circle")
      .attr("cx", orbitCenterX)
      .attr("cy", orbitCenterY)
      .attr("r", orbitRadius)
      .attr("stroke", "rgba(255, 255, 255, 0.3)")
      .attr("stroke-width", 0.6)
      .attr("stroke-dasharray", "2,2")
      .attr("fill", "none");

    svg.append("line")
      .attr("x1", orbitCenterX)
      .attr("y1", orbitCenterY - orbitRadius - 5)
      .attr("x2", orbitCenterX)
      .attr("y2", orbitCenterY - orbitRadius + 5)
      .attr("stroke", "#ff8c00")
      .attr("stroke-width", 0.6);

    // Double-headed arrow
    svg.append("line")
      .attr("x1", orbitCenterX + orbitRadius + 5)
      .attr("y1", orbitCenterY)
      .attr("x2", -10)
      .attr("y2", orbitCenterY)
      .attr("stroke", "rgba(255, 255, 255, 0.5)")
      .attr("stroke-width", 1)
      .attr("marker-start", `url(#arrow-left-${period})`)
      .attr("marker-end", `url(#arrow-right-${period})`);

    // Orbit ball (will be moved each frame)
    const orbitBall = svg.append("g").attr("class", "orbit-ball");
    orbitBall.append("circle").attr("r", 4).attr("fill", `url(#ballGradient-${period})`);
    orbitBallRef.current = orbitBall as any;

    // Generate cosine wave
    const wavePoints: [number, number][] = Array.from({ length: 100 }, (_, i) => {
      const x = (i / 99) * numPeriods * 2 * Math.PI;
      return [x, Math.cos(x)];
    });

    // Wave gradient
    const waveGradient = defs
      .append("linearGradient")
      .attr("id", `cosineGradient-${period}`)
      .attr("gradientUnits", "userSpaceOnUse")
      .attr("x1", "0%")
      .attr("y1", "0%")
      .attr("x2", "100%")
      .attr("y2", "0%");
    waveGradient.append("stop").attr("offset", "0%").attr("stop-color", color).attr("stop-opacity", 0.4);
    waveGradient.append("stop").attr("offset", "100%").attr("stop-color", color).attr("stop-opacity", 0.1);

    // Draw wave path
    const lineGen = line<[number, number]>()
      .x((d) => xScale(d[0]))
      .y((d) => yScale(d[1]));

    svg.append("path")
      .datum(wavePoints)
      .attr("fill", "none")
      .attr("stroke", `url(#cosineGradient-${period})`)
      .attr("stroke-width", 1)
      .attr("d", lineGen);

    // Period markers
    for (let i = 0; i <= numPeriods; i++) {
      const x = xScale(i * 2 * Math.PI);
      svg.append("line")
        .attr("x1", x).attr("y1", -innerHeight / 4)
        .attr("x2", x).attr("y2", innerHeight / 4)
        .attr("stroke", "rgba(255, 255, 255, 0.2)")
        .attr("stroke-width", 1);

      if (i === 1) {
        svg.append("line")
          .attr("x1", 0).attr("y1", -innerHeight / 4)
          .attr("x2", x).attr("y2", -innerHeight / 4)
          .attr("stroke", "rgba(255, 255, 255, 0.2)")
          .attr("stroke-width", 1);

        svg.append("text")
          .attr("x", x / 2)
          .attr("y", 2.0)
          .attr("fill", "rgba(255, 255, 255, 0.8)")
          .attr("font-size", "12px")
          .attr("text-anchor", "middle")
          .text("T");
      }
    }

    // Wave ball (will be moved each frame)
    const waveBall = svg.append("g").attr("class", "wave-ball");
    waveBall.append("circle").attr("r", 4).attr("fill", `url(#ballGradient-${period})`);
    waveBallRef.current = waveBall as any;

    return () => {
      waveBallRef.current = undefined;
      orbitBallRef.current = undefined;
    };
  }, [period, numPeriods, color, isRunning]);

  // Subscribe to time ticks — only updates ball positions, no SVG rebuild
  useEffect(() => {
    if (!isRunning) return;

    const unsubscribe = subscribe((elapsedTime: number) => {
      const scales = scalesRef.current;
      const orbitGeom = orbitGeomRef.current;
      const waveBall = waveBallRef.current;
      const orbitBall = orbitBallRef.current;

      if (!scales || !orbitGeom || !waveBall || !orbitBall) return;

      const { xScale, yScale } = scales;
      const { centerX: orbitCenterX, centerY: orbitCenterY, radius: orbitRadius } = orbitGeom;

      // Update wave ball position
      const x = (elapsedTime * (2 * Math.PI) / period) % (numPeriods * 2 * Math.PI);
      const y = Math.cos(x);
      waveBall.attr("transform", `translate(${xScale(x)},${yScale(y)})`);

      // Update orbit ball position
      const angle = -Math.PI / 2 + (elapsedTime * (2 * Math.PI) / period);
      const orbitX = orbitCenterX + Math.cos(angle) * orbitRadius;
      const orbitY = orbitCenterY + Math.sin(angle) * orbitRadius;
      orbitBall.attr("transform", `translate(${orbitX},${orbitY})`);
    });

    return unsubscribe;
  }, [subscribe, period, numPeriods, isRunning]);

  return <svg ref={svgRef} className="w-full" style={{ maxHeight: "60px" }} />;
}
