// The one door to Konva. The full package registers every shape and filter and was the
// largest part of a student's first download; this loads the core plus only what the app draws.
// Using a new shape means importing it here (konva.test.ts checks it).
import Core from 'konva/lib/Core'
import type Full from 'konva'
import 'konva/lib/shapes/Circle'
import 'konva/lib/shapes/Image'
import 'konva/lib/shapes/Line'
import 'konva/lib/shapes/Rect'
import 'konva/lib/shapes/RegularPolygon'
import 'konva/lib/shapes/Text'

// Typed as the full package: only what is registered above exists at run time.
export const konva = Core as unknown as typeof Full

export {
  Circle,
  Group,
  Image,
  Layer,
  Line,
  Rect,
  RegularPolygon,
  Stage,
  Text,
} from 'react-konva/lib/ReactKonvaCore'
