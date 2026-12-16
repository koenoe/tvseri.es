import Foundation

extension AppModel {
    public enum ProfileSaveOutcome: Sendable, Equatable {
        case saved
        /// 409: the username is someone else's.
        case taken
        /// 400: the server's rules refused a field.
        case invalid
        /// The session ended under it: ask to sign in.
        case signedOut
        case failed
    }

    /// Saves the member's name and username (`PUT /api/app/me`, the web
    /// form's `updateProfileFor`) and holds the member the server answers.
    public func saveProfile(name: String, username: String) async -> ProfileSaveOutcome {
        struct Payload: Encodable {
            let name: String
            let username: String
        }
        let response: APIResponse
        do {
            response = try await services.client.put("/api/app/me", json: Payload(name: name, username: username))
        } catch .unexpectedStatus(409) {
            return .taken
        } catch .unexpectedStatus(400) {
            return .invalid
        } catch {
            await handle(error)
            return error == .signedOut ? .signedOut : .failed
        }
        guard phase == .signedIn else { return .failed }
        let decoded = await decodeOffMain(Me.self, from: response.body)
        // The session may have ended while the answer was decoded.
        guard phase == .signedIn, let saved = try? decoded.get() else {
            return .failed
        }
        if let previous = me?.username, previous != saved.username {
            // Kept under the old handle: the profile now answers at the new one.
            services.screens.remove(.profileOverview(username: previous))
        }
        services.screens.save(response, for: .me)
        me = saved
        return .saved
    }

    /// The server's hint for a draft username (`GET /api/app/me/username-check`),
    /// sent with the saved one, as the web's form holds it: the server
    /// checks by the session and words the hint, without reading the member.
    public func checkUsername(_ draft: String, oldLink: Bool = true) async throws(LoadError) -> UsernameCheck {
        let saved = me?.username ?? ""
        let query: KeyValuePairs<String, String> = oldLink
            ? ["username": draft, "saved": saved]
            : ["username": draft, "saved": saved, "oldLink": "0"]
        return try await sendProfileRequest(UsernameCheck.self) {
            try await services.client.get("/api/app/me/username-check", query: query)
        }
    }

    /// Saves the member's country (`PUT /api/app/me/region`) and keeps the
    /// Streaming services page the server answers for it, read from where
    /// the phone is (`phoneRegion`), as the page is.
    public func changeRegion(_ code: String, phoneRegion: String = Locale.appRegion) async throws(LoadError) -> SettingsServices {
        struct Payload: Encodable {
            let region: String
        }
        let phone = Locale.regionCode(phoneRegion)
        var kept: APIResponse?
        let answer = try await sendProfileRequest(SettingsServices.self) {
            let response = try await services.client.put("/api/app/me/region", query: ["region": phone], json: Payload(region: code))
            kept = response
            return response
        }
        if let kept { services.screens.save(kept, for: .settingsServices(region: phone)) }
        recordRegion(answer.region.code)
        return answer
    }

    /// After a services save, the page's list is the one the API kept.
    func recordSavedServices(_ result: ProfileWatchProvidersResult, region: String) {
        let screen = Screen<SettingsServices>.settingsServices(region: region)
        guard var page = services.screens.stored(screen),
              let body = try? JSONEncoder().encode({ page.selected = result.services; return page }())
        else { return }
        services.screens.save(APIResponse(status: 200, body: body, etag: nil), for: screen)
    }

    private func recordRegion(_ code: String) {
        guard var member = me, member.region != code else { return }
        member.region = code
        keep(member)
    }

    /// A change the device made to the member: shown now and kept as the
    /// stored `/me`, so the next launch paints it before the server answers.
    func keep(_ member: Me) {
        me = member
        if let body = try? JSONEncoder().encode(member) {
            services.screens.save(APIResponse(status: 200, body: body, etag: nil), for: .me)
        }
    }
}
