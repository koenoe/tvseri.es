import Foundation

extension HomeViewer {
    /// Applies viewer discovery filtering, Binge / ConnectedBy overrides, and
    /// signed-in Versus copy matching web (`rows.ts`). Sections emptied by
    /// filtering return empty items so callers hide the section cleanly.
    public func adapted(_ section: Home.Section, signedIn: Bool, me: HomeMe?) -> Home.Section {
        guard signedIn, let me else { return section }
        var copy = section
        let continueIds = Set(me.continueWatching?.items.map(\.seriesId) ?? [])
        let thisWeekIds = Set(me.thisWeek.map(\.seriesId))
        let aboveIds = continueIds.union(thisWeekIds)
        switch section.kind {
        case .topPicks, .hiddenGems:
            let excluded = watchedIds.union(watchlistIds).union(aboveIds)
            if !excluded.isEmpty {
                copy.items = section.items.filter { !excluded.contains($0.id) }
            }
        case .pickOne:
            if let personal = me.pickOne, !personal.isEmpty {
                let liveExcluded = watchedIds.union(inProgressIds)
                copy.items = liveExcluded.isEmpty
                    ? personal
                    : personal.filter { !liveExcluded.contains($0.id) }
            } else {
                let excluded = watchedIds.union(inProgressIds).union(aboveIds)
                if !excluded.isEmpty {
                    copy.items = section.items.filter { !excluded.contains($0.id) }
                }
            }
        case .feature:
            if var feature = section.feature, var binge = feature.binge {
                let excluded = watchedIds.union(watchlistIds).union(aboveIds)
                if !excluded.isEmpty {
                    binge.choices = binge.choices.filter { !excluded.contains($0.show.id) }
                }
                feature.binge = binge.choices.isEmpty ? nil : binge
                copy.feature = feature
            }
        case .toy:
            if var toy = section.toy {
                if var versus = toy.versus {
                    if let line = me.versusLine, !line.isEmpty {
                        versus.line = line
                    }
                    let excluded = hiddenIds.union(aboveIds)
                    if !excluded.isEmpty {
                        versus.pairs = versus.pairs.filter { !excluded.contains($0.left.id) && !excluded.contains($0.right.id) }
                    }
                    toy.versus = versus.pairs.isEmpty ? nil : versus
                    copy.toy = toy
                } else if var connectedBy = toy.connectedBy {
                    if let own = me.connectedBy {
                        toy.connectedBy = own.paths.isEmpty ? nil : own
                    } else {
                        let excluded = hiddenIds.union(aboveIds)
                        if !excluded.isEmpty {
                            connectedBy.paths = connectedBy.paths.filter { path in
                                guard let end = path.nodes.last, end.kind == .show else { return false }
                                return !excluded.contains(end.id)
                            }
                        }
                        toy.connectedBy = connectedBy.paths.isEmpty ? nil : connectedBy
                    }
                    copy.toy = toy
                }
            }
        default:
            break
        }
        return copy
    }
}
