import Core
import SwiftUI

/// `heroShade.ts`' RECIPE: [alpha, at %] stops per kind and width.
struct HeroShadeRecipe {
    let mask: [(Double, Double)]
    let reach: CGFloat
    let header: CGFloat
    let blur: CGFloat
    var foot: [(Double, Double)]?
    var side: [(Double, Double)]?

    init(_ kind: HeroShade.Kind, wide: Bool) {
        blur = wide ? 60 : 44
        switch (kind, wide) {
        case (.show, false):
            mask = [(1, 0), (1, 42), (0.5, 64), (0, 90)]
            reach = 200
            header = 130
        case (.show, true):
            mask = [(1, 0), (1, 48), (0.55, 72), (0, 96)]
            reach = 0
            header = 150
            foot = [(1, 0), (0.5, 18), (0, 40)]
            side = [(0.78, 0), (0.6, 22), (0.3, 44), (0, 66)]
        case (.spotlight, false):
            mask = [(1, 0), (1, 46), (0.55, 68), (0, 92)]
            reach = 220
            header = 130
        case (.spotlight, true):
            mask = [(1, 0), (1, 50), (0.6, 70), (0, 94)]
            reach = 260
            header = 150
            side = [(0.55, 0), (0.3, 28), (0, 55)]
        }
    }
}
