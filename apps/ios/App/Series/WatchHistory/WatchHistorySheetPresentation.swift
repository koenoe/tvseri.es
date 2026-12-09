import SwiftUI

struct WatchHistorySheetPresentation: ViewModifier {
    let asSheet: Bool
    @Binding var detent: PresentationDetent

    func body(content: Content) -> some View {
        if asSheet {
            content
                .presentationDetents([.medium, .large], selection: $detent)
                .presentationDragIndicator(.visible)
                .duoSheetPlacement()
        } else {
            content
        }
    }
}
