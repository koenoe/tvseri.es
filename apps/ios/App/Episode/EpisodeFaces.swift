import Core
import SwiftUI

/// GUEST STARRING and their faces (`EpisodeFaces.tsx`, the board's 44 pt
/// faces with a 2 pt white ring, each 10 over the last): only people with a
/// photo, at most ten, as the web; as many as fit the column. No guest stars
/// with photos, no row. The board draws no Starring faces in any pose.
///
/// Hidden from VoiceOver: the credits below read every guest with their
/// character, and the faces lead nowhere until the person page exists.
struct EpisodeFaces: View {
    let credits: [Episode.Credit]
    var onOpenCredits: (() -> Void)? = nil

    @Environment(\.redactionReasons) private var redaction

    /// The block the web draws as faces. The answer names roles only in
    /// words, so this matches the server's heading.
    private static let guestRole = "Guest starring"
    private static let face: CGFloat = 44
    /// Each face overlaps the last by 10 (the board's `k-faces`).
    private static let overlap: CGFloat = -(Spacing.s8 + Spacing.s2)

    var body: some View {
        if let guests = credits.first(where: { $0.role == Self.guestRole }) {
            // While loading, the placeholder's faces stand as blank circles.
            let people = Array(guests.people.filter { !$0.image.isEmpty || !redaction.isEmpty }.prefix(10))
            if !people.isEmpty {
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    Text(guests.role)
                        .textCase(.uppercase)
                        .kitFont(.overline)
                        .foregroundStyle(.white.opacity(0.6))
                    ViewThatFits(in: .horizontal) {
                        ForEach((1...people.count).reversed(), id: \.self) { shown in
                            row(people.prefix(shown))
                        }
                    }
                }
                .accessibilityHidden(true)
            }
        }
    }

    private func row(_ people: ArraySlice<Person>) -> some View {
        HStack(spacing: Self.overlap) {
            ForEach(people) { person in
                Picture(person.image, .face)
                    .frame(width: Self.face, height: Self.face)
                    // The web's ring sits outside the photo (a 2 px shadow).
                    .overlay(Circle().inset(by: -1).stroke(.white, lineWidth: 2))
                    .castFacePreview(person, onOpenCredits: onOpenCredits)
            }
        }
        .fixedSize()
    }
}

/// The faces' place when the episode's read failed (the web's failed
/// `FacesSkeleton`): "The credits didn't load." over six dashed slots of
/// the faces' size, so the column keeps its shape.
struct CreditsUnavailable: View {
    private static let slots = 6

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            Text(.creditsUnavailable)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.8))
            HStack(spacing: Spacing.s4) {
                ForEach(0 ..< Self.slots, id: \.self) { _ in
                    Ghost(shape: Circle(), look: .failed)
                        .frame(width: 44, height: 44)
                }
            }
        }
        .accessibilityElement(children: .combine)
    }
}
