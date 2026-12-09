import Core
import SwiftUI

/// Paginated Following / Followers sheet (`ProfileSocialSheet`), used in native
/// `.sheet` (Held Tall / Open Wide) and `ClosedBottomCard` (Closed Duo).
struct ProfileSocialSheet: View {
    @Bindable var session: ProfileSession
    let initialKind: ProfileSocialKind
    let toast: ToastCenter
    var asSheet = true
    var onClose: () -> Void = {}

    @Environment(AppModel.self) private var model
    @Environment(MemberNavigator.self) private var memberNavigator: MemberNavigator?
    @Environment(\.closedCardDrag) private var closedCardDrag
    @State private var kind: ProfileSocialKind
    @State private var detent: PresentationDetent = .medium

    init(
        session: ProfileSession,
        initialKind: ProfileSocialKind,
        toast: ToastCenter,
        asSheet: Bool = true,
        onClose: @escaping () -> Void = {}
    ) {
        self.session = session
        self.initialKind = initialKind
        self.toast = toast
        self.asSheet = asSheet
        self.onClose = onClose
        self._kind = State(initialValue: initialKind)
    }

    var body: some View {
        Group {
            if asSheet {
                NavigationStack {
                    sheetBody
                        .background {
                            Color(.ground)
                                .opacity(detent == .large ? 1 : 0)
                                .ignoresSafeArea()
                                .animation(.easeInOut(duration: 0.24), value: detent == .large)
                        }
                        .containerBackground(.clear, for: .navigation)
                        .navigationTitle("@\(session.username)")
                        .navigationBarTitleDisplayMode(.inline)
                        .sheetChrome()
                        .toolbar {
                            SheetClose(action: onClose)
                        }
                }
                // The page's toast sits under the sheet: a failure shows here.
                .overlay { ToastOverlay(center: toast) }
                .presentationDetents([.medium, .large], selection: $detent)
                .presentationDragIndicator(.visible)
                .duoSheetPlacement()
            } else {
                sheetBody
            }
        }
        .task(id: kind) {
            if session.socialPages[kind] == nil {
                await session.loadSocialPage(kind: kind, model: model)
            }
        }
    }

    private var sheetBody: some View {
        let page = session.socialPages[kind]
        let isLoading = session.loadingSocialKind == kind && page == nil

        return VStack(spacing: Spacing.s12) {
            Picker("List", selection: $kind) {
                ForEach(ProfileSocialKind.allCases) { item in
                    Text(item.label).tag(item)
                }
            }
            .pickerStyle(.segmented)
            .padding(.horizontal, Spacing.s20)
            .padding(.top, asSheet ? Spacing.s8 : Spacing.s12)

            ScrollView {
                LazyVStack(spacing: Spacing.s8) {
                    if isLoading {
                        ForEach(0..<4, id: \.self) { _ in
                            HStack(spacing: Spacing.s12) {
                                VStack(alignment: .leading, spacing: Spacing.s6) {
                                    Capsule().fill(.white.opacity(0.08)).frame(width: 110, height: 14)
                                    Capsule().fill(.white.opacity(0.06)).frame(width: 160, height: 12)
                                }
                                Spacer()
                                Capsule().fill(.white.opacity(0.08)).frame(width: 84, height: 32)
                            }
                            .padding(Spacing.s16)
                            .background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 16))
                        }
                        .redacted(reason: .placeholder)
                        .ghostPulse()
                    } else if let page, page.items.isEmpty {
                        ContentUnavailableView(
                            kind == .following ? "Nobody followed yet" : "No followers yet",
                            systemImage: "person.2"
                        )
                        .padding(.top, Spacing.s24)
                    } else if let page {
                        ForEach(page.items) { person in
                            let liveFollowing = model.profileStore.isFollowing(person.username, fallback: person.isFollowing)
                            ProfileCirclePersonRow(
                                person: person,
                                isFollowing: liveFollowing,
                                isBusy: model.profileStore.isFollowPending(person.username),
                                onOpenProfile: {
                                    onClose()
                                    memberNavigator?.open(MemberRoute(username: person.username))
                                },
                                onToggleFollow: {
                                    Task { await toggleFollow(person, currentlyFollowing: liveFollowing) }
                                }
                            )
                        }

                        if page.nextCursor != nil {
                            DashedFoldPill(
                                title: "Load more",
                                isLoading: session.loadingSocialKind == kind
                            ) {
                                Task { await session.loadSocialPage(kind: kind, model: model, more: true) }
                            }
                            .padding(.top, Spacing.s8)
                        }
                    }
                }
                .padding(.horizontal, Spacing.s20)
                .padding(.bottom, Spacing.s24)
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

    private func toggleFollow(_ person: ProfileSocialPage.Person, currentlyFollowing: Bool) async {
        let ok = await session.toggleFollow(person.username, currentlyFollowing: currentlyFollowing, model: model)
        if !ok {
            toast.show("Couldn’t update follow.", isError: true)
        }
    }
}
