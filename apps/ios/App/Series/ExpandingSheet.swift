import SwiftUI

/// A series sheet held tall that rises half way on the system's glass and
/// fades to `ground` as it goes up to the top (Cast & crew, Your circle,
/// Watch history): inline title, Close and the grabber.
struct ExpandingSheet<Content: View>: View {
    let title: Text
    let ground: Color
    let onClose: () -> Void
    @ViewBuilder let content: Content

    @State private var detent: PresentationDetent = .medium

    var body: some View {
        let expanded = detent == .large
        NavigationStack {
            content
                .background {
                    ground
                        .opacity(expanded ? 1 : 0)
                        .ignoresSafeArea()
                        .animation(.easeInOut(duration: 0.24), value: expanded)
                }
                .containerBackground(.clear, for: .navigation)
                .navigationTitle(title)
                .toolbarTitleDisplayMode(.inline)
                .sheetChrome()
                .toolbar {
                    SheetClose(action: onClose)
                }
        }
        .presentationDetents([.medium, .large], selection: $detent)
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
    }
}
