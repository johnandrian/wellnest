// The check-in's faces, drawn instead of emoji so they look the same on every phone and browser, follow the theme,
// and read at any size: a ring, two eyes, and a mouth that goes from a deep frown (level 0) through a straight line
// (2) to a wide smile (4). Each level has its color from the app's red-to-teal scale; once one is picked, it's filled
// and a little bigger, and the others fade.
import { View } from "react-native";
import { scaleColor } from "./theme";

// How far each mouth bends, as a share of its width, and which way.
const MOUTHS = [
  { bend: 0.42, smile: false },
  { bend: 0.2, smile: false },
  { bend: 0, smile: false },
  { bend: 0.2, smile: true },
  { bend: 0.42, smile: true },
] as const;

export function Face({ level, size = 28, picked = false, dim = false }: { level: number; size?: number; picked?: boolean; dim?: boolean }) {
  const color = scaleColor(level / 4);
  const stroke = Math.max(2, Math.round(size / 13));
  const eye = Math.max(3, Math.round(size / 8.5));
  const inner = size - 2 * stroke; // children are placed inside the ring's border
  const mouthW = size * 0.48;
  const { bend, smile } = MOUTHS[Math.min(4, Math.max(0, level))];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: stroke,
        borderColor: color,
        backgroundColor: picked ? color + "40" : "transparent",
        opacity: dim ? 0.45 : 1,
      }}
    >
      {[0.32, 0.68].map((x) => (
        <View key={x} style={{ position: "absolute", width: eye, height: eye, borderRadius: eye / 2, backgroundColor: color, top: size * 0.36 - eye / 2 - stroke, left: size * x - eye / 2 - stroke }} />
      ))}
      <Mouth width={mouthW} bend={bend} smile={smile} stroke={stroke} color={color} left={(inner - mouthW) / 2} middle={size * 0.66 - stroke} />
    </View>
  );
}

// A piece of a circle's outline, cut out by a box that shows only its bottom (a smile) or its top (a frown); a straight
// line when it doesn't bend. `middle`: where the mouth's middle sits, from the top of the face's inside.
function Mouth({ width, bend, smile, stroke, color, left, middle }: { width: number; bend: number; smile: boolean; stroke: number; color: string; left: number; middle: number }) {
  if (!bend) return <View style={{ position: "absolute", left, top: middle - stroke / 2, width, height: stroke, borderRadius: stroke / 2, backgroundColor: color }} />;
  // The arc's height over its width (the sagitta), and the circle that has it.
  const h = width * bend;
  const r = (h * h + (width / 2) ** 2) / (2 * h);
  const boxH = h + stroke;
  return (
    <View style={{ position: "absolute", left: left - stroke / 2, top: middle - boxH / 2, width: width + stroke, height: boxH, overflow: "hidden" }}>
      <View
        style={{
          position: "absolute",
          width: 2 * r,
          height: 2 * r,
          borderRadius: r,
          borderWidth: stroke,
          borderColor: color,
          left: (width + stroke) / 2 - r,
          // A smile shows the circle's bottom edge, a frown its top edge.
          top: smile ? boxH - 2 * r : 0,
        }}
      />
    </View>
  );
}
