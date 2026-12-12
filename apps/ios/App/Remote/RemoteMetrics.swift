import CoreGraphics
import SwiftUI

/// The Remote's proportions across its three presentations (`Show · Remote`,
/// web's `components/remote/styles.ts`):
/// - `popover` (open wide): the web's compact 336 pt floating card (`r8` keys,
///   `88 pt` tall, `112 × 63` 16:9 still, `16 / 10` padding).
/// - `compactSheet` (closed Duo): bar-clearing 384 pt bottom card (`r12` keys,
///   `96 / 98 pt` tall, `128 × 72` 16:9 still so the label never cramps).
/// - `sheet` (held tall): full-width bottom sheet (`r12` keys, `104 pt` tall,
///   `144 × 80` still).
nonisolated enum RemoteMetrics {
    enum Density: Hashable, Sendable {
        case popover
        case compactSheet
        case sheet

        /// A key's corners: 8 in the 16-corner popover (concentric), 12 in sheets.
        var keyRadius: CGFloat {
            self == .popover ? 8 : 12
        }

        /// The big key's minimum height.
        var bigKeyHeight: CGFloat {
            switch self {
            case .popover: 88
            case .compactSheet: 96
            case .sheet: 104
            }
        }

        /// The big key's inner padding.
        var bigKeyPadding: EdgeInsets {
            switch self {
            case .popover:
                EdgeInsets(top: Spacing.s8, leading: Spacing.s12, bottom: Spacing.s8, trailing: Spacing.s12)
            case .compactSheet, .sheet:
                EdgeInsets(top: Spacing.s12, leading: Spacing.s12, bottom: Spacing.s12, trailing: Spacing.s12)
            }
        }

        /// The big key's 16:9 still slot.
        var stillSize: CGSize {
            switch self {
            case .popover: CGSize(width: 112, height: 63)
            case .compactSheet: CGSize(width: 128, height: 72)
            case .sheet: CGSize(width: 144, height: 80)
            }
        }

        /// A small key (in a row of 2 or 3) minimum height.
        var smallKeyHeight: CGFloat {
            switch self {
            case .popover: 88
            case .compactSheet: 98
            case .sheet: 104
            }
        }

        /// A wide key (alone in its row) minimum height.
        var wideKeyHeight: CGFloat {
            self == .popover ? 72 : 80
        }

        /// Top padding for a small key with a meta line underneath.
        var smallKeyTop: CGFloat {
            switch self {
            case .popover: Spacing.s16
            case .compactSheet: Spacing.s20
            case .sheet: Spacing.s20 + Spacing.s2
            }
        }

        /// Bottom padding for a small key.
        var smallKeyBottom: CGFloat {
            self == .popover ? Spacing.s8 + Spacing.s2 : Spacing.s12
        }

        /// Top padding for a wide key.
        var wideKeyTop: CGFloat {
            Spacing.s12 + Spacing.s2
        }
    }

    /// The 2 pt edge at a key's foot (`inset 0 -2px` rk-edge); 1 pt pressed.
    static let keyEdge: CGFloat = 2
    /// Still corner radius (6 pt in every density).
    static let stillRadius: CGFloat = 6
    /// The keys' icon slot, which the pending spinner takes over.
    static let icon: CGFloat = 20
    /// Open wide popover width (`w-84` = 336 pt).
    static let popoverWidth: CGFloat = 336
    /// Held tall sheet's first frame before keys are measured.
    static let sheetEstimate: CGFloat = 56 + 104 + Spacing.s8 + 104 + Spacing.s16
}

extension EnvironmentValues {
    @Entry var remoteDensity = RemoteMetrics.Density.sheet
}
