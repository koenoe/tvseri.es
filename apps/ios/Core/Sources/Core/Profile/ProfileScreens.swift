import Foundation

extension Screen where Value == ProfileOverview {
    /// Personal or visitor profile Overview screen (`GET /api/app/u/[username]/overview`).
    public static func profileOverview(
        username: String,
        region: String = Locale.appRegion
    ) -> Screen<ProfileOverview> {
        let handle = normalizedHandle(username)
        let code = Locale.regionCode(region)
        return Screen(
            key: "profile-overview-\(handle)-\(code)",
            path: "/api/app/u/\(handle)/overview",
            access: .member,
            query: ["region": code]
        )
    }
}

extension Screen where Value == ProfileLibrary {
    /// Library shelf screen (`GET /api/app/u/[username]/library`) with full query support.
    public static func profileLibrary(
        username: String,
        shelf: ProfileLibrary.Shelf? = nil,
        filter: ProfileLibrary.WatchingFilter? = nil,
        sort: String? = nil,
        q: String? = nil,
        fromLetter: String? = nil,
        withFilter: ProfileLibrary.WithFilter? = nil,
        cursor: String? = nil,
        before: Int? = nil
    ) -> Screen<ProfileLibrary> {
        let handle = normalizedHandle(username)
        var items: [URLQueryItem] = []
        if let shelf, shelf != .unknown { items.append(URLQueryItem(name: "shelf", value: shelf.rawValue)) }
        if let filter, filter != .unknown { items.append(URLQueryItem(name: "filter", value: filter.rawValue)) }
        if let sort, !sort.isEmpty { items.append(URLQueryItem(name: "sort", value: sort)) }
        if let q, !q.isEmpty { items.append(URLQueryItem(name: "q", value: q)) }
        if let fromLetter, !fromLetter.isEmpty { items.append(URLQueryItem(name: "from", value: fromLetter)) }
        if let withFilter, withFilter != .unknown { items.append(URLQueryItem(name: "with", value: withFilter.rawValue)) }
        if let cursor, !cursor.isEmpty { items.append(URLQueryItem(name: "cursor", value: cursor)) }
        if let before, before > 0 { items.append(URLQueryItem(name: "before", value: String(before))) }

        let key = [
            "profile-library",
            handle,
            shelf?.rawValue ?? "default",
            filter?.rawValue ?? "-",
            sort ?? "-",
            q ?? "-",
            fromLetter ?? "-",
            withFilter?.rawValue ?? "-",
            cursor ?? "-",
            before.map(String.init) ?? "-",
        ].joined(separator: "|")

        return Screen(
            key: key,
            path: "/api/app/u/\(handle)/library",
            access: .member,
            queryItems: items,
            persists: (cursor ?? "").isEmpty && (before ?? 0) <= 0 && (q ?? "").isEmpty
        )
    }
}

extension Screen where Value == ProfileCalendar {
    /// Member calendar screen (`GET /api/app/u/[username]/calendar`), its
    /// dates where the viewer is when they saved no country (the web's).
    public static func profileCalendar(
        username: String,
        region: String = Locale.appRegion
    ) -> Screen<ProfileCalendar> {
        let handle = normalizedHandle(username)
        let code = Locale.regionCode(region)
        return Screen(
            key: "profile-calendar-\(handle)-\(code)",
            path: "/api/app/u/\(handle)/calendar",
            access: .member,
            query: ["region": code]
        )
    }
}

extension Screen where Value == ProfileHistory {
    /// Member diary/history screen (`GET /api/app/u/[username]/history`).
    public static func profileHistory(
        username: String,
        from: ProfileWatchSource? = nil,
        month: String? = nil,
        cursor: String? = nil,
        timeZone: String = TimeZone.current.identifier
    ) -> Screen<ProfileHistory> {
        let handle = normalizedHandle(username)
        var items: [URLQueryItem] = [URLQueryItem(name: "tz", value: timeZone)]
        if let from, from != .unknown { items.append(URLQueryItem(name: "from", value: from.rawValue)) }
        if let month, !month.isEmpty { items.append(URLQueryItem(name: "month", value: month)) }
        if let cursor, !cursor.isEmpty { items.append(URLQueryItem(name: "cursor", value: cursor)) }

        let key = [
            "profile-history",
            handle,
            from?.rawValue ?? "-",
            month ?? "-",
            cursor ?? "-",
            timeZone,
        ].joined(separator: "|")

        return Screen(
            key: key,
            path: "/api/app/u/\(handle)/history",
            access: .member,
            queryItems: items,
            persists: (cursor ?? "").isEmpty
        )
    }
}

extension Screen where Value == ProfileCircle {
    /// Member Circle screen (`GET /api/app/u/[username]/circle`).
    public static func profileCircle(username: String) -> Screen<ProfileCircle> {
        let handle = normalizedHandle(username)
        return Screen(
            key: "profile-circle-\(handle)",
            path: "/api/app/u/\(handle)/circle",
            access: .member
        )
    }
}

extension Screen where Value == ProfileStats {
    /// Public yearly Stats screen (`GET /api/app/u/[username]/stats/[year]`).
    public static func profileStats(username: String, year: Int) -> Screen<ProfileStats> {
        let handle = normalizedHandle(username)
        return Screen(
            key: "profile-stats-\(handle)-\(year)",
            path: "/api/app/u/\(handle)/stats/\(year)",
            access: .public
        )
    }
}

private func normalizedHandle(_ raw: String) -> String {
    raw.trimmingCharacters(in: CharacterSet(charactersIn: "@ ")).lowercased()
}
