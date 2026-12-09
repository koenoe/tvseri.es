import SwiftUI

/// Skeleton matching web `FullIdentitySkeleton` and `CompactIdentitySkeleton`
/// before `/api/app/u/[username]/overview` lands.
struct ProfileHeaderPlaceholder: View {
    let username: String
    var compact = false

    @Environment(\.pose) private var pose

    var body: some View {
        if compact {
            HStack(alignment: .center, spacing: Spacing.s12) {
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    Text("@\(username)")
                        .font(.custom(KitFont.Face.jakarta.name, size: 32))
                        .foregroundStyle(.white)
                        .frame(minHeight: 40, alignment: .leading)
                    RoundedRectangle(cornerRadius: 4)
                        .fill(.white.opacity(0.05))
                        .frame(width: 192, height: 13)
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                Capsule()
                    .fill(.white.opacity(0.05))
                    .frame(width: 74, height: 32)
            }
            .padding(.top, Spacing.s8)
            .redacted(reason: .placeholder)
        } else {
            VStack(alignment: .leading, spacing: 22) {
                Text("@\(username)")
                    .font(.custom(KitFont.Face.jakarta.name, size: 48))
                    .foregroundStyle(.white)
                    .lineLimit(1)

                if pose == .wide {
                    HStack(alignment: .top, spacing: Spacing.s40) {
                        linesGhost.frame(maxWidth: .infinity, alignment: .leading)
                        VStack(alignment: .leading, spacing: 22) {
                            RoundedRectangle(cornerRadius: 4)
                                .fill(.white.opacity(0.05))
                                .frame(height: 22)
                            RoundedRectangle(cornerRadius: 10)
                                .fill(.white.opacity(0.05))
                                .frame(height: 42)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                } else {
                    linesGhost
                    RoundedRectangle(cornerRadius: 4)
                        .fill(.white.opacity(0.05))
                        .frame(height: 22)
                    RoundedRectangle(cornerRadius: 10)
                        .fill(.white.opacity(0.05))
                        .frame(height: 42)
                }
            }
            .redacted(reason: .placeholder)
        }
    }

    private var linesGhost: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            RoundedRectangle(cornerRadius: 4)
                .fill(.white.opacity(0.05))
                .frame(width: 176, height: 17)
            RoundedRectangle(cornerRadius: 4)
                .fill(.white.opacity(0.05))
                .frame(width: 208, height: 17)
            RoundedRectangle(cornerRadius: 4)
                .fill(.white.opacity(0.05))
                .frame(width: 192, height: 17)
        }
    }
}
