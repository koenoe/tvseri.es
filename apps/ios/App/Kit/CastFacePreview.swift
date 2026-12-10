import Artwork
import Core
import SwiftUI

/// Custom context-menu preview card for a cast or guest star face (`long-press-and-season-plan.md`):
/// larger circular portrait + full name + character / role, then "Open person" (first, where the
/// page can push it) and "Open cast & crew" when available.
struct CastFacePreview: ViewModifier {
    let person: Person
    var onOpenCredits: (() -> Void)? = nil

    @Environment(\.openPerson) private var openPerson

    func body(content: Content) -> some View {
        content
            .contentShape(.contextMenuPreview, Circle())
            .contextMenu {
                if let openPerson {
                    Button(String(localized: .personOpen), systemImage: "person") {
                        openPerson(PersonRoute(id: person.id, name: person.name))
                    }
                }
                if let onOpenCredits {
                    Button("Open cast & crew", systemImage: "person.2", action: onOpenCredits)
                }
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

extension View {
    /// Attaches a Cast / Guest Star context menu preview showing the person's
    /// larger headshot, name, and character / role.
    func castFacePreview(_ person: Person, onOpenCredits: (() -> Void)? = nil) -> some View {
        modifier(CastFacePreview(person: person, onOpenCredits: onOpenCredits))
    }
}
