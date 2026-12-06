import SwiftUI

extension View {
    /// Reports the window's size, bars and keyboard included: the pose and
    /// the fold are read from the window, never from a view the bars or the
    /// keyboard have shrunk.
    func onWindowSize(_ action: @escaping (CGSize) -> Void) -> some View {
        background {
            Color.clear
                .ignoresSafeArea()
                .onGeometryChange(for: CGSize.self) { $0.size } action: { action($0) }
        }
    }
}
