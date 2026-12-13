import Artwork
import Core
import SwiftUI

/// Custom context-menu preview card for a cast or guest star face (`long-press-and-season-plan.md`):
/// larger circular portrait + full name + character / role, then "Open person" (first, where the
/// page can push it), "Open cast & crew" when available, and Share: the person page, as the
/// Person page shares it (owner, 12 Dec).
struct CastFacePreview: ViewModifier {
    let person: Person
    var onOpenCredits: (() -> Void)? = nil

    func body(content: Content) -> some View {
        content
            .contentShape(.contextMenuPreview, Circle())
            .contextMenu {
                CastFaceKeys(person: person, onOpenCredits: onOpenCredits)
            } preview: {
                VStack(spacing: Spacing.s12) {
                    Picture(person.image, .face, slot: .poster)
                        .frame(width: 112, height: 112)
                        .clipShape(.circle)
                        .overlay(Circle().strokeBorder(.white, lineWidth: 2))
                    VStack(spacing: Spacing.s4) {
                        Text(person.name)
                            .kitFont(.title3)
                            .foregroundStyle(.white)
                            .multilineTextAlignment(.center)
                        if !person.role.isEmpty {
                            Text(person.role)
                                .kitFont(.bodySm)
                                .foregroundStyle(.white.opacity(0.75))
                                .multilineTextAlignment(.center)
                                .lineLimit(3)
                        }
                    }
                }
                .padding(Spacing.s24)
                .frame(minWidth: 220, maxWidth: 280)
                .background(Color.ink)
            }
    }
}

/// A face's menu: Open person (where the page can push it), Open cast &
/// crew (where the row has it), then Share, as the Person page shares.
struct CastFaceKeys: View {
    let person: Person
    var onOpenCredits: (() -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.openPerson) private var openPerson

    var body: some View {
        if let openPerson {
            Button(String(localized: .personOpen), systemImage: "person") {
                openPerson(PersonRoute(id: person.id, name: person.name))
            }
        }
        if let onOpenCredits {
            Button("Open cast & crew", systemImage: "person.2", action: onOpenCredits)
        }
        Section {
            ShareKey(url: shareURL, subject: person.name)
        }
    }

    /// The Person page's own link once it's in hand, else `/person/id`.
    private var shareURL: URL? {
        model.webURL(PersonPage.webPath(person.id, page: model.cached(.person(person.id))))
    }
}

extension View {
    /// Attaches a Cast / Guest Star context menu preview showing the person's
    /// larger headshot, name, and character / role.
    func castFacePreview(_ person: Person, onOpenCredits: (() -> Void)? = nil) -> some View {
        modifier(CastFacePreview(person: person, onOpenCredits: onOpenCredits))
    }
}
