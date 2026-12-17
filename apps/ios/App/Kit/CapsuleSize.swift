import SwiftUI
import UIKit

/// Shared capsule size scale for `PrimaryCapsule` and `BorderedCapsule`
/// (web `controls.css` + iOS 27 control proportions):
/// - `lg`: 48 pt (`body` 16 pt 500, 20 pt icon, 10 pt gap) — full-width CTAs
///   (`Open {series}` in phone Binge, `Sign in`, `Try again`, `Update`),
///   matching iOS 27's native segmented/control scale so full-width buttons
///   never look shorter or smaller than the controls above them.
/// - `md`: 44 pt (`bodySm` 14 pt 500, 16 pt icon, 8 pt gap) — web's default
///   `<ButtonLink>` (`Stills`, wide `Binge`, `Countdown`).
/// - `sm`: 44 pt (`bodySm` 14 pt 500, 16 pt icon, 8 pt gap) — unified with
///   `md` across all Home row, card, header, and toy capsules (`Your profile`,
///   `Calendar`, `Fact`, `WhatsOn`, `Versus`, `Watchlist`, `Roll again`).
/// - `xs`: 32 pt (`caption` 12 pt 500, 16 pt icon, 8 pt gap) — `WatchedGroup`.
/// - `compact`: 36 pt (`bodySm` 14 pt 500, 16 pt icon, 8 pt gap) — a row's
///   failed card's Try again (web `ROW_TRY_AGAIN`).
enum CapsuleSize: Equatable, Sendable {
    case lg, md, sm
    /// 32 with a `caption` label (Guide · Buttons xs): the watched group's Show / Hide.
    case xs
    /// 36 with a `bodySm` label: a row's failed card's Try again (`ROW_TRY_AGAIN`).
    case compact
    /// 40 with a `bodySm` label, 18 after it: a pass's Sync now and Create
    /// a new URL (the passes' white `md`, spec §1.1); its hit area still 44
    case pass

    var height: CGFloat {
        switch self {
        case .lg: 48
        case .md, .sm: 44
        case .xs: 32
        case .compact: 36
        case .pass: 40
        }
    }

    /// `height` scaled with Dynamic Type as the label's text style, so every
    /// capsule of one size (and Apple's button beside them) matches.
    func scaledHeight(at typeSize: DynamicTypeSize) -> CGFloat {
        let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
        return UIFontMetrics(forTextStyle: textStyle.uiKit).scaledValue(for: height, compatibleWith: traits)
    }

    /// `pill-lg` 20, `pill-md` / `pill-sm` 16, `pill-xs` 14.
    var padding: CGFloat {
        switch self {
        case .lg: Spacing.s20
        case .md, .sm, .compact: Spacing.s16
        case .pass: 18
        case .xs: 14
        }
    }

    /// Leading padding when an icon precedes the label (`has-[>svg:first-child]`).
    var iconPadding: CGFloat {
        switch self {
        case .lg: Spacing.s16
        case .md, .sm, .compact, .pass: 14
        case .xs: 10
        }
    }

    /// Web `BUTTON_ICON_SIZE`: 20 on `lg`, 16 on `md`/`sm`/`xs`.
    var iconSize: CGFloat {
        self == .lg ? 20 : 16
    }

    /// Web `pill-lg` `gap-2.5` (10 pt), `gap-2` (8 pt) on smaller sizes.
    var iconGap: CGFloat {
        self == .lg ? 10 : Spacing.s8
    }

    var font: KitFont {
        switch self {
        case .lg: .body
        case .md, .sm, .compact, .pass: .bodySm
        case .xs: .caption
        }
    }

    var textStyle: Font.TextStyle {
        switch self {
        case .lg: .callout
        case .md, .sm, .compact, .pass: .subheadline
        case .xs: .caption
        }
    }
}
