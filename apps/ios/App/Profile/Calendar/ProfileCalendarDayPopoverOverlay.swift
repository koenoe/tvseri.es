import Core
import SwiftUI

/// Open Wide (`951 pt`) 380 pt floating Calendar Day popover matching
/// `Overlays-calendar-day.dc.html`: dark translucent material (`r: 26`),
/// half-aware positioning keeping `455...495 pt` fold clear, no close `×`,
/// and tap-outside dismiss.
struct ProfileCalendarDayPopoverOverlay: View {
    let target: ProfileCalendarDayTarget?
    let calendar: ProfileCalendar?
    @Binding var selectedDate: String
    let onNavigate: () -> Void
    let onClose: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var measuredHeight: CGFloat = 280
    @State private var lastAnchorFrame: CGRect = .zero

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 26)
        let cardSurface = Color(.sRGB, red: 31 / 255, green: 35 / 255, blue: 36 / 255, opacity: 0.94)

        GeometryReader { proxy in
            let container = proxy.frame(in: .global)
            let resolvedAnchor = target?.anchorFrame ?? lastAnchorFrame
            let frame = CalendarDayPopoverPlacement.resolve(
                container: container,
                anchorFrame: resolvedAnchor,
                popoverHeight: measuredHeight
            )
            let localOrigin = CGPoint(x: frame.minX - container.minX, y: frame.minY - container.minY)
            let maxScrollHeight = max(220, container.height - 32)

            ZStack(alignment: .topLeading) {
                if target != nil {
                    Color.black.opacity(0.18)
                        .ignoresSafeArea()
                        .contentShape(.rect)
                        .onTapGesture { onClose() }
                        .accessibilityAddTraits(.isButton)
                        .accessibilityLabel(Text(.close))
                        .transition(.opacity)
                }

                if target != nil, let calendar {
                    let content = ProfileCalendarDayContent(
                        calendar: calendar,
                        selectedDate: $selectedDate,
                        showHeader: true,
                        asSheet: false,
                        onNavigate: onNavigate,
                        onDismiss: onClose
                    )
                    .padding(14)

                    CappedHeightLayout(maxHeight: maxScrollHeight) {
                        ViewThatFits(in: .vertical) {
                            content
                            ScrollView {
                                content
                            }
                            .scrollIndicators(.hidden)
                            .scrollBounceBehavior(.basedOnSize)
                        }
                    }
                    .frame(width: frame.width)
                    .background(.ultraThinMaterial, in: shape)
                    .background(cardSurface, in: shape)
                    .overlay {
                        shape.strokeBorder(.white.opacity(0.2), lineWidth: 0.5)
                            .allowsHitTesting(false)
                    }
                    .clipShape(shape)
                    .shadow(color: .black.opacity(0.88), radius: 30, y: 18)
                    .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { measuredHeight = $0 }
                    .offset(x: localOrigin.x, y: localOrigin.y)
                    .transition(.opacity.combined(with: .scale(scale: 0.96, anchor: .top)))
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
        .ignoresSafeArea()
        .onChange(of: target) { _, next in
            if let next {
                lastAnchorFrame = next.anchorFrame
            }
        }
        .animation(reduceMotion ? nil : .spring(response: 0.25, dampingFraction: 0.88), value: target?.date)
        .allowsHitTesting(target != nil)
    }
}
