import SwiftUI

/// Two panes that meet at the fold open wide: the leading one ends 20 pt
/// before the window's middle and the trailing one starts 20 pt after it, so
/// nothing sits in the band over the hinge (HIG Designing for iPhone Duo).
/// Closed and held tall the panes stack.
struct FoldPanes<Leading: View, Trailing: View>: View {
    var stackSpacing: CGFloat = Spacing.s24
    @ViewBuilder let leading: Leading
    @ViewBuilder let trailing: Trailing

    @Environment(\.pose) private var pose
    @Environment(\.foldX) private var foldX
    @State private var minX: CGFloat = 0

    var body: some View {
        if pose == .wide {
            HStack(alignment: .top, spacing: Spacing.foldGap) {
                leading.frame(width: leadingWidth, alignment: .topLeading)
                trailing.frame(maxWidth: .infinity, alignment: .topLeading)
            }
            .onGeometryChange(for: CGFloat.self) { $0.frame(in: .global).minX } action: { minX = $0 }
        } else {
            VStack(alignment: .leading, spacing: stackSpacing) {
                leading
                trailing
            }
        }
    }

    private var leadingWidth: CGFloat {
        max(0, foldX - Spacing.foldGap / 2 - minX)
    }
}
