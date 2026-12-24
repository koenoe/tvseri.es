import SwiftUI
import UIKit

/// The height of a sheet's content before the sheet has laid it out: laid
/// out once off screen, at the sheet's width, as the sheet opens. SwiftUI asks
/// for the detents first, and a height that changes on the way up steps.
final class SheetEstimate {
    private var height: CGFloat?

    /// - Parameter environment: the sheet's own, for its type size and pose.
    func height(of content: some View, in environment: EnvironmentValues) -> CGFloat {
        if let height { return height }
        let host = UIHostingController(rootView: content
            .fixedSize(horizontal: false, vertical: true)
            .environment(\.self, environment))
        host.safeAreaRegions = []
        let size = host.sizeThatFits(in: CGSize(width: environment.windowSize.width, height: .greatestFiniteMagnitude))
        height = size.height
        return size.height
    }
}
