import Core
import SwiftUI

/// The drawing's parts at the web's units (`HowItWorksDrawing.tsx`), each
/// building in once as the page shows (`drawing.module.css`): step n starts
/// 240 ms (the page's arrival) plus 75 ms × n in; its arrow draws in 140 ms,
/// its boxes rise 4 pt in 160 ms from 70 ms after, its pills and
/// arrowheads fade in 100 ms from 110 ms after. Reduce Motion: drawn at once.
struct HowItWorksParts: View {
    let geometry: HowItWorksGeometry
    let layout: HowItWorks.Layout
    let logos: [String: String]

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var built = false

    var body: some View {
        ZStack(alignment: .topLeading) {
            ForEach(Array(zip(geometry.zones, layout.zones).enumerated()), id: \.offset) { _, part in
                Zone(rect: part.0, words: part.1)
            }
            ForEach(Array(geometry.arrows.enumerated()), id: \.offset) { _, arrow in
                ArrowPart(arrow: arrow, built: built, timing: timing(arrow.step))
            }
            ForEach(Array(zip(geometry.nodes, layout.nodes).enumerated()), id: \.offset) { _, part in
                NodeBox(box: part.0, node: part.1)
                    .modifier(Rise(built: built, timing: timing(part.1.step)))
            }
            ServiceBox(box: geometry.service, words: layout.service, logos: logos)
                .modifier(Rise(built: built, timing: timing(5)))
            ForEach(Array(zip(geometry.pills, layout.pills).enumerated()), id: \.offset) { _, part in
                PillPart(pill: part.0, words: part.1)
                    .opacity(built ? 1 : 0)
                    .animation(timing(part.1.step).fade, value: built)
            }
        }
        .offset(x: -geometry.bounds.minX, y: -geometry.bounds.minY)
        .frame(width: geometry.bounds.width, height: geometry.bounds.height, alignment: .topLeading)
        .task { built = true }
    }

    private func timing(_ step: Int) -> Timing {
        Timing(start: reduceMotion ? nil : 0.24 + 0.075 * Double(step))
    }
}

/// One step's three animations; none under Reduce Motion
private struct Timing {
    let start: Double?

    var line: Animation? { start.map { Fold.sheetEase(0.14).delay($0) } }
    var rise: Animation? { start.map { Fold.sheetEase(0.16).delay($0 + 0.07) } }
    var fade: Animation? { start.map { Animation.linear(duration: 0.1).delay($0 + 0.11) } }
}

private struct Rise: ViewModifier {
    let built: Bool
    let timing: Timing

    func body(content: Content) -> some View {
        content
            .opacity(built ? 1 : 0)
            .offset(y: built ? 0 : 4)
            .animation(timing.rise, value: built)
    }
}

/// The drawing's colours (`MUTED`, `SOFT`, `CYAN`) and its opaque fills,
/// mixed from the page's ground as the web mixes `--color-page`
enum HowItWorksInk {
    static let muted = Color.white.opacity(0.62)
    static let soft = Color.white.opacity(0.8)
    static let cyan = Color(.sRGB, red: 0, green: 1, blue: 1)

    /// `--node-fill`: the ground with 6% white, opaque over the arrows
    static var node: some View { Color(.ground).overlay(Color.white.opacity(0.06)) }
    /// `--pill-fill`: the ground with 40% black
    static var pill: some View { Color(.ground).overlay(Color.black.opacity(0.4)) }

    static func font(_ size: CGFloat, _ weight: Font.Weight) -> Font {
        Font(KitFont.uiFont(face: .inter, size: size, weight: weight, textStyle: nil, typeSize: .large, legibility: nil))
    }
}

/// SVG's text sits on its baseline at `y`; `centred` puts `x` at its middle
private struct DrawnText: View {
    let text: String
    let x: CGFloat
    let baseline: CGFloat
    let size: CGFloat
    var weight: Font.Weight = .regular
    var tracking: CGFloat = 0
    var colour: Color = HowItWorksInk.muted
    var centred = false

    var body: some View {
        Text(verbatim: text)
            .font(HowItWorksInk.font(size, weight))
            .tracking(tracking)
            .foregroundStyle(colour)
            .fixedSize()
            // A point, not alignment guides: those moved the pill around a
            // centred text too, half its width off its arrow.
            .frame(width: 0, height: 0, alignment: Alignment(horizontal: centred ? .center : .leading, vertical: .firstTextBaseline))
            .offset(x: x, y: baseline)
    }
}

private struct Zone: View {
    let rect: CGRect
    let words: HowItWorks.Layout.Zone

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        ZStack(alignment: .topLeading) {
            shape
                .fill(.white.opacity(0.025))
                .overlay { shape.stroke(.white.opacity(0.16), style: StrokeStyle(lineWidth: 1, dash: [5, 5])) }
                .frame(width: rect.width, height: rect.height)
                .offset(x: rect.minX, y: rect.minY)
            DrawnText(text: words.label, x: rect.minX + 14, baseline: rect.minY + 22, size: 10.5, weight: .semibold, tracking: 0.84)
            if let sub = words.sub {
                DrawnText(text: sub, x: rect.minX + 14, baseline: rect.minY + 37, size: 10.5)
            }
        }
    }
}

private struct ArrowPart: View {
    let arrow: HowItWorksGeometry.Arrow
    let built: Bool
    let timing: Timing

    var body: some View {
        let ink = arrow.cyan ? HowItWorksInk.cyan : HowItWorksInk.muted
        ZStack(alignment: .topLeading) {
            line
                .trim(from: 0, to: built ? 1 : 0)
                .stroke(ink, lineWidth: 1.5)
                .animation(timing.line, value: built)
            head
                .fill(ink)
                .opacity(built ? 1 : 0)
                .animation(timing.fade, value: built)
        }
    }

    private var line: Path {
        Path { path in path.addLines(arrow.points) }
    }

    /// The web's marker: a 7-unit triangle whose tip sits on the end,
    /// turned along the last segment
    private var head: Path {
        guard arrow.points.count > 1 else { return Path() }
        let end = arrow.points[arrow.points.count - 1]
        let before = arrow.points[arrow.points.count - 2]
        let angle = atan2(end.y - before.y, end.x - before.x)
        let triangle = Path { path in
            path.move(to: CGPoint(x: -9, y: -5))
            path.addLine(to: CGPoint(x: 1, y: 0))
            path.addLine(to: CGPoint(x: -9, y: 5))
            path.closeSubpath()
        }
        let transform = CGAffineTransform(translationX: end.x, y: end.y)
            .rotated(by: angle)
            .scaledBy(x: 0.7, y: 0.7)
        return triangle.applying(transform)
    }
}

private struct NodeBox: View {
    let box: HowItWorksGeometry.Box
    let node: HowItWorks.Layout.Node

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        let height = 42 + CGFloat(node.lines.count) * 16
        ZStack(alignment: .topLeading) {
            Group {
                if node.accent {
                    HowItWorksInk.node.overlay(HowItWorksInk.cyan.opacity(0.07))
                } else {
                    HowItWorksInk.node
                }
            }
            .clipShape(shape)
            .overlay { shape.strokeBorder(node.accent ? HowItWorksInk.cyan : .white.opacity(0.2), lineWidth: node.accent ? 1.5 : 1) }
            .frame(width: box.width, height: height)
            .offset(x: box.x, y: box.y)
            Image(systemName: Self.symbol(node.icon))
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(node.accent ? HowItWorksInk.cyan : HowItWorksInk.soft)
                .frame(width: 14, height: 14)
                .offset(x: box.x + 14, y: box.y + 13)
            DrawnText(text: node.title, x: box.x + 34, baseline: box.y + 25, size: 12.5, weight: .semibold, colour: .white)
            ForEach(Array(node.lines.enumerated()), id: \.offset) { index, line in
                DrawnText(text: line, x: box.x + 14, baseline: box.y + 43 + CGFloat(index) * 16, size: 11)
            }
        }
    }

    /// The web's line icons, as the app draws icons: SF Symbols
    private static func symbol(_ icon: String) -> String {
        switch icon {
        case "browser": "laptopcomputer"
        case "api": "globe"
        case "key": "key"
        case "database": "cylinder"
        case "lock": "lock"
        case "history": "tv"
        default: "circle"
        }
    }
}

/// The watch history on the service: no icon, its services' logos in two
/// rows of three under its words (the web's `WatchHistoryLogos`)
private struct ServiceBox: View {
    let box: HowItWorksGeometry.Box
    let words: HowItWorks.Layout.Service?
    let logos: [String: String]

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        ZStack(alignment: .topLeading) {
            HowItWorksInk.node
                .clipShape(shape)
                .overlay { shape.strokeBorder(.white.opacity(0.2), lineWidth: 1) }
                .frame(width: box.width, height: 114)
                .offset(x: box.x, y: box.y)
            if let words {
                DrawnText(text: words.title, x: box.x + 14, baseline: box.y + 25, size: 12.5, weight: .semibold, colour: .white)
                DrawnText(text: words.line, x: box.x + 14, baseline: box.y + 43, size: 11)
                ForEach(Array(words.logos.enumerated()), id: \.offset) { index, id in
                    if let logo = logos[id] {
                        LogoMark(url: logo) { Color.white.opacity(0.08) }
                            .frame(width: 18, height: 18)
                            .clipShape(.rect(cornerRadius: 4))
                            .offset(x: box.x + 14 + CGFloat(index % 3) * 33.4, y: box.y + 54 + CGFloat(index / 3) * 26)
                    }
                }
            }
        }
    }
}

private struct PillPart: View {
    let pill: HowItWorksGeometry.Pill
    let words: HowItWorks.Layout.Pill

    var body: some View {
        ZStack(alignment: .topLeading) {
            HowItWorksInk.pill
                .clipShape(.rect(cornerRadius: 10))
                .frame(width: pill.width, height: 4 + CGFloat(words.lines.count) * 16)
                .offset(x: pill.x, y: pill.y)
            ForEach(Array(words.lines.enumerated()), id: \.offset) { index, line in
                DrawnText(
                    text: line,
                    x: pill.centre,
                    baseline: pill.y + 14 + CGFloat(index) * 16,
                    size: 11,
                    weight: .medium,
                    colour: words.cyan ? HowItWorksInk.cyan : HowItWorksInk.soft,
                    centred: true
                )
            }
        }
    }
}
