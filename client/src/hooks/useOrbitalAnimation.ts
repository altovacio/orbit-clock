import { useRef, useCallback, useEffect } from 'react';
import { select } from 'd3-selection';
import { BALL_GRADIENTS, BALL_FILTERS, BALL_SIZES } from "@/config/orbitConfig";
import { useSettings } from "@/contexts/SettingsContext";
import { useTime } from '@/contexts/TimeContext';
import { BALL_COLORS } from "@/config/orbitConfig";
import { getBallSize, getHighlightSize } from "@/config/orbitConfig";

interface UseOrbitalAnimationProps {
  svgRef: React.RefObject<SVGSVGElement>;
  type: string;
  numOrbits?: number;
  scale?: number;
  periods?: number[];
  onTopReached?: (orbitIndex: number) => void;
  isVisible?: boolean;
}

export function useOrbitalAnimation({
  svgRef,
  type,
  numOrbits = 2,
  scale = 1,
  periods = [3000, 5000],
  onTopReached,
  isVisible = true,
}: UseOrbitalAnimationProps) {
  const lastTopRef = useRef<boolean[]>([]);
  const { starSize, colorScheme, colorMode } = useSettings();
  const { getElapsedTime, subscribe } = useTime();

  // Store latest props in refs so the subscription callback always has current values
  const propsRef = useRef({ type, numOrbits, scale, periods, starSize, colorScheme, colorMode, onTopReached, isVisible });
  propsRef.current = { type, numOrbits, scale, periods, starSize, colorScheme, colorMode, onTopReached, isVisible };

  // Subscribe to time ticks — this runs every rAF without triggering React re-renders
  useEffect(() => {
    const unsubscribe = subscribe((elapsedTime: number) => {
      const { type, numOrbits, scale, periods, starSize, colorScheme, colorMode, onTopReached, isVisible } = propsRef.current;

      if (!isVisible || !svgRef.current) return;

      const svg = select(svgRef.current);
      const width = 400;
      const centerX = width / 2;
      const centerY = width / 2;
      const baseRadius = (width * 0.35) * scale;

      // Initialize lastTopRef if needed
      if (lastTopRef.current.length !== numOrbits) {
        lastTopRef.current = new Array(numOrbits).fill(false);
      }

      const orbits = type === 'single' || type === 'single-timer' ? 1 : numOrbits;

      for (let i = 0; i < orbits; i++) {
        const period = periods[i] || 3000 + i * 1000;
        const angle = -Math.PI / 2 + (elapsedTime * (2 * Math.PI) / period) % (2 * Math.PI);
        const radius = baseRadius * ((i + 1) / orbits);

        const x = centerX + Math.cos(angle) * radius;
        const y = centerY + Math.sin(angle) * radius;

        // Get colors from config based on current mode
        const colors = BALL_COLORS(colorMode)[i % BALL_COLORS(colorMode).length];

        // Create or update the ball using config values
        svg.selectAll(`.orbit${i + 1}`)
          .data([null])
          .join('g')
          .attr('class', `orbit${i + 1}`)
          .attr('transform', `translate(${x},${y})`)
          .call(g => {
            // Highlight layer (only in high quality)
            if (colorScheme === 'highQuality') {
              g.selectAll('circle.ball-highlight')
                .data([null])
                .join('circle')
                .attr('class', 'ball-highlight')
                .attr('r', BALL_SIZES.highlight * starSize)
                .attr('fill', colors.secondary)
                .attr('opacity', 0.4);
            }

            // Core layer
            g.selectAll('circle.ball-core')
              .data([null])
              .join('circle')
              .attr('class', 'ball-core')
              .attr('r', BALL_SIZES.base * starSize)
              .attr('fill', colorScheme === 'highQuality'
                ? `url(#${BALL_GRADIENTS.default.id(i, colorScheme)})`
                : colors.primary)
              .attr('filter', colorScheme === 'highQuality'
                ? `url(#${BALL_FILTERS.glow.id(i, colorScheme)})`
                : null)
              .attr('opacity', BALL_SIZES.coreOpacity);
          });

        // Check if ball is at the north position (top)
        const isAtTop = Math.abs(Math.sin(angle) + 1) < 0.01;
        if (isAtTop && !lastTopRef.current[i] && onTopReached) {
          onTopReached(i);
        }
        lastTopRef.current[i] = isAtTop;
      }
    });

    return unsubscribe;
  }, [subscribe, svgRef]);

  // startAnimation / stopAnimation are now no-ops since the subscription handles everything
  const startAnimation = useCallback(() => {}, []);
  const stopAnimation = useCallback(() => {}, []);

  return { startAnimation, stopAnimation };
}
