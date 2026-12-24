import SwiftUI
import Testing
@testable import tvseries

/// Search's card and the keyboard (DESIGN.md, Search: 8 pt above it). 9 Dec:
/// with Recent up the card floated about 140 pt above the keyboard, as
/// SwiftUI's own keyboard avoidance moved the card on top of the overlay's
/// own padding by the keyboard's overlap (`SearchOverlayLayout`).
struct SearchOverlayLayoutTests {
    /// Keyboard end frames as the app received them: closed from the Duo
    /// simulator's log; held tall measured on the owner's Duo (366 pt).
    @Test(arguments: [
        (Pose.closed, CGSize(width: 466, height: 678), CGRect(x: 0, y: 374, width: 466, height: 304)),
        (Pose.tall, CGSize(width: 669, height: 951), CGRect(x: 0, y: 585, width: 669, height: 366)),
    ])
    func cardFootSitsEightPointsAboveARealKeyboard(pose: Pose, size: CGSize, keyboard: CGRect) {
        let container = CGRect(origin: .zero, size: size)
        let layout = SearchOverlayLayout.resolve(
            container: container,
            safeArea: EdgeInsets(top: 24, leading: 0, bottom: 20, trailing: 0),
            keyboardOverlap: container.maxY - keyboard.minY,
            pose: pose,
            kitWide: false,
            leadingPane: nil,
            leadingBarInset: 0,
            trailingBarInset: pose == .closed ? 84 : 0
        )
        #expect(container.maxY - layout.bottom == keyboard.minY - Spacing.s8)
        #expect(layout.keyboardVisible)
    }

    /// Never offset twice nor clipped, at every pose, keyboard, bar and inset.
    @Test func searchOverlayLayoutNeverDoubleOffsetsOrClipsAcrossAllStates() {
        let keyboardHeights: [CGFloat] = [0, 216, 260, 288, 305, 340]
        let barInsets: [CGFloat] = [0, 66, 84]
        let safeTops: [CGFloat] = [0, 24, 50]
        let safeBottoms: [CGFloat] = [0, 20, 34]

        for pose in [Pose.closed, .tall, .wide] {
            let size: CGSize = switch pose {
            case .closed: CGSize(width: 466, height: 678)
            case .tall: CGSize(width: 669, height: 951)
            case .wide: CGSize(width: 951, height: 669)
            }
            let kitWide = pose == .wide
            let leadingPane: CGFloat? = kitWide ? 423 : nil

            for kbHeight in keyboardHeights {
                for leadingBar in barInsets {
                    for trailingBar in barInsets {
                        for safeTop in safeTops {
                            for safeBottom in safeBottoms {
                                let resolved = SearchOverlayLayout.resolve(
                                    container: CGRect(origin: .zero, size: size),
                                    safeArea: EdgeInsets(top: safeTop, leading: 0, bottom: safeBottom, trailing: 0),
                                    keyboardOverlap: kbHeight,
                                    pose: pose,
                                    kitWide: kitWide,
                                    leadingPane: leadingPane,
                                    leadingBarInset: leadingBar,
                                    trailingBarInset: trailingBar
                                )
                                if kbHeight > 0 {
                                    #expect(resolved.bottom == kbHeight + Spacing.s8)
                                } else if pose == .tall {
                                    #expect(resolved.bottom == max(safeBottom, Spacing.s8))
                                } else {
                                    #expect(resolved.bottom == Spacing.s8)
                                }
                                #expect(resolved.top == max(safeTop, Spacing.s8))
                                #expect(resolved.maxCardHeight >= 140)
                                #expect(resolved.keyboardVisible == (kbHeight > 0))
                                // Open wide the card keeps the trailing pane;
                                // closed it clears the bars until the keyboard
                                // is up; held tall the bars are top and bottom.
                                let sides: (leading: CGFloat, trailing: CGFloat) = switch pose {
                                case .wide: (leadingBar + Spacing.page + 423 + Spacing.foldGap, trailingBar)
                                case .closed where kbHeight == 0: (leadingBar, trailingBar)
                                case .closed, .tall: (0, 0)
                                }
                                #expect(resolved.leading == sides.leading + Spacing.s8)
                                #expect(resolved.trailing == sides.trailing + Spacing.s8)
                            }
                        }
                    }
                }
            }
        }
    }
}
