import SwiftUI

/// Resolves the Open Wide (`951 pt`) 380 pt floating calendar day popover
/// frame so it always stays strictly on the tapped day's side of the Duo
/// vertical fold (`455...495 pt`) and never covers the right vertical tab bar.
enum CalendarDayPopoverPlacement {
    static let defaultWidth: CGFloat = 380
    static let defaultFoldRange: ClosedRange<CGFloat> = 455...495
    static let defaultTrailingBarInset: CGFloat = 66

    static func resolve(
        container: CGRect,
        anchorFrame: CGRect,
        popoverWidth: CGFloat = defaultWidth,
        popoverHeight: CGFloat,
        foldRange: ClosedRange<CGFloat> = defaultFoldRange,
        trailingBarInset: CGFloat = defaultTrailingBarInset
    ) -> CGRect {
        let clampedWidth = min(popoverWidth, max(240, container.width - Spacing.s32))
        let maxHeight = max(220, container.height - Spacing.s32)
        let resolvedHeight = min(popoverHeight, maxHeight)

        let rightHalfMinX = max(container.minX + Spacing.s16, foldRange.upperBound)
        let rightHalfMaxX = container.maxX - trailingBarInset - 10

        let leftHalfMinX = container.minX + Spacing.page
        let leftHalfMaxX = max(leftHalfMinX + clampedWidth, foldRange.lowerBound - 8)

        let foldMidX = (foldRange.lowerBound + foldRange.upperBound) / 2
        let anchorIsLeft = anchorFrame != .zero && anchorFrame.midX <= foldMidX

        let minX: CGFloat
        if anchorIsLeft, (leftHalfMaxX - leftHalfMinX) >= clampedWidth {
            let centered = anchorFrame.midX - clampedWidth / 2
            minX = min(max(leftHalfMinX, centered), leftHalfMaxX - clampedWidth)
        } else {
            let centered = anchorFrame == .zero
                ? rightHalfMinX
                : anchorFrame.midX - clampedWidth / 2
            minX = min(max(rightHalfMinX, centered), max(rightHalfMinX, rightHalfMaxX - clampedWidth))
        }

        let minAllowedY = container.minY + Spacing.s16
        let maxAllowedY = max(minAllowedY, container.maxY - Spacing.s16 - resolvedHeight)
        let y: CGFloat
        if anchorFrame == .zero {
            y = min(max(minAllowedY, container.midY - resolvedHeight / 2), maxAllowedY)
        } else {
            let below = anchorFrame.maxY + 10
            if below + resolvedHeight <= container.maxY - Spacing.s16 {
                y = below
            } else {
                let above = anchorFrame.minY - 10 - resolvedHeight
                y = min(max(minAllowedY, above), maxAllowedY)
            }
        }

        return CGRect(x: minX, y: y, width: clampedWidth, height: resolvedHeight)
    }
}
