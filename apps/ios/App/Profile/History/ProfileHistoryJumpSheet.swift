import Core
import SwiftUI

/// Web `JumpSheet`: a native `.sheet` around the one `ProfileHistoryJumpList`
/// (This week, the years' folds, their months).
struct ProfileHistoryJumpSheet: View {
    let jump: ProfileHistory.Jump
    let activeMonth: String?
    let isOwner: Bool
    var asSheet = true
    var onJumpLatest: () -> Void
    var onSelectMonth: (String) -> Void
    var onClose: () -> Void

    @Environment(\.closedCardDrag) private var closedCardDrag
    @State private var detent: PresentationDetent = .medium

    init(
        jump: ProfileHistory.Jump,
        activeMonth: String?,
        isOwner: Bool,
        asSheet: Bool = true,
        onJumpLatest: @escaping () -> Void,
        onSelectMonth: @escaping (String) -> Void,
        onClose: @escaping () -> Void
    ) {
        self.jump = jump
        self.activeMonth = activeMonth
        self.isOwner = isOwner
        self.asSheet = asSheet
        self.onJumpLatest = onJumpLatest
        self.onSelectMonth = onSelectMonth
        self.onClose = onClose
    }

    var body: some View {
        if asSheet {
            NavigationStack {
                yearsScroll
                    .background {
                        Color(.ground)
                            .opacity(detent == .large ? 1 : 0)
                            .ignoresSafeArea()
                            .animation(.easeInOut(duration: 0.24), value: detent == .large)
                    }
                    .containerBackground(.clear, for: .navigation)
                    .navigationTitle("Jump to")
                    .navigationBarTitleDisplayMode(.inline)
                    .sheetChrome()
                    .toolbar {
                        SheetClose(action: onClose)
                    }
            }
            .presentationDetents([.medium, .large], selection: $detent)
            .presentationDragIndicator(.visible)
            .duoSheetPlacement()
        } else {
            yearsScroll
        }
    }

    private var yearsScroll: some View {
        ScrollView {
            ProfileHistoryJumpList(
                jump: jump,
                activeMonth: activeMonth,
                isOwner: isOwner,
                onJumpLatest: onJumpLatest,
                onSelectMonth: onSelectMonth
            )
            .padding(.horizontal, Spacing.s16)
            .padding(.vertical, Spacing.s12)
        }
        .scrollIndicators(.hidden)
        .onScrollGeometryChange(for: Bool.self) { geometry in
            geometry.contentOffset.y + geometry.contentInsets.top > 12
        } action: { _, scrolled in
            if scrolled {
                closedCardDrag?.onExpand?()
            }
        }
    }
}
