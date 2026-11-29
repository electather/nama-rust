//! The Server's Users, their Devices, Plugin Connections, Personal settings and Home layouts:
//! `nama.v1.UserService`.

use std::sync::Arc;

use buffa::EnumValue;
use connectrpc::{ConnectError, RequestContext, Response, ServiceRequest, ServiceResult};
use nama_plugin_api::PluginId;
use nama_proto::nama::v1::{
    self as proto, ChangePasswordRequest, ChangePasswordResponse, CreateInviteRequest,
    CreateInviteResponse, CreateUserFromAccountRequest, CreateUserFromAccountResponse,
    CreateUserRequest, CreateUserResponse, DeletePersonalSettingsRequest,
    DeletePersonalSettingsResponse, DeletePluginConnectionRequest, DeletePluginConnectionResponse,
    DeleteUserRequest, DeleteUserResponse, GetDefaultPermissionsRequest,
    GetDefaultPermissionsResponse, GetHomeLayoutRequest, GetHomeLayoutResponse, GetUserLinkRequest,
    GetUserLinkResponse, ListDevicesRequest, ListDevicesResponse, ListInvitesRequest,
    ListInvitesResponse, ListNotificationPreferencesRequest, ListNotificationPreferencesResponse,
    ListPersonalSettingsRequest, ListPersonalSettingsResponse, ListPluginConnectionsRequest,
    ListPluginConnectionsResponse, ListUsersRequest, ListUsersResponse, NotificationKind,
    NotificationPreference, Permission, PluginConnection, PluginConnectionState,
    PollWatchSyncLinkRequest, PollWatchSyncLinkResponse, RefusalReason, ReorderHomeRowsRequest,
    ReorderHomeRowsResponse, ResetHomeLayoutRequest, ResetHomeLayoutResponse, ResetPasswordRequest,
    ResetPasswordResponse, RevokeDeviceRequest, RevokeDeviceResponse, RevokeInviteRequest,
    RevokeInviteResponse, SetDefaultPermissionsRequest, SetDefaultPermissionsResponse,
    SetHomeLayoutRequest, SetHomeLayoutResponse, SetLibraryAccessRequest, SetLibraryAccessResponse,
    SetMaximumAgeRequest, SetMaximumAgeResponse, SetNotificationPreferenceRequest,
    SetNotificationPreferenceResponse, SetPermissionsRequest, SetPermissionsResponse,
    StartPluginConnectionRequest, StartPluginConnectionResponse, StartUserLinkRequest,
    StartUserLinkResponse, StartWatchSyncLinkRequest, StartWatchSyncLinkResponse,
    UnlinkUserRequest, UnlinkUserResponse, UpdatePersonalSettingsRequest,
    UpdatePersonalSettingsResponse, UserService,
};
use tracing::Instrument as _;

use crate::{
    browse::HomeLayouts,
    connections::{self, Connections},
    content_ratings::MaximumAge,
    db::Database,
    images::PluginLogos,
    link::Linking,
    playback::limit_to_proto,
    plugin_settings::PluginSettings,
    server_settings::ServerUrl,
    signed_urls::signed_by,
    users::{
        self, AskedHomeLayout, Avatars, Caller, LibraryAccess, Permissions, User, UserHomeLayout,
        Users, notification_preferences_of, set_notification_preference,
    },
};

use super::{
    browse::{home_layout_refused, home_layout_to_proto},
    caller, calling_device, database_failed,
    personal_settings::{self, personal_to_proto},
    playback::cap_from_proto,
    plugins::{change_refused, settings_from_proto},
    refuse,
    server::{home_layout_from_proto, home_row_from_proto},
    server_link, signed_out, unknown_enum_value, url_signer,
};

mod refusals;

/// `nama.v1.UserService`: managing the Server's Users, their Devices and Plugin Connections. Needs
/// `PERMISSION_MANAGE_USERS`, which [`require_access`](super::require_access) enforces, but for
/// the self-service RPCs `access::ACCESS` opens to any session, which check for themselves with
/// [`user_asked_about`] or act only on the caller.
pub(super) struct UserServiceHandler {
    pub(super) users: Users,
    pub(super) connections: Connections,
    /// The Plugins, and each User's Personal settings for them.
    pub(super) plugin_settings: PluginSettings,
    /// The Manifests' logos, stored as their URLs are handed out.
    pub(super) plugin_logos: PluginLogos,
    /// Where the notification preferences and Home layouts are stored.
    pub(super) db: Arc<Database>,
    /// What Invites' links start with.
    pub(super) server_url: ServerUrl,
    /// Reads and saves each User's Home layout.
    pub(super) home_layouts: HomeLayouts,
    /// Asked to Link the caller to an Account, and to Unlink a deleted User.
    pub(super) linking: Linking,
    /// Told when a User is deleted, so their Avatar goes too, and each User's Avatar URL, which `ListUsers` carries.
    pub(super) avatars: Avatars,
}

#[expect(
    refining_impl_trait,
    reason = "plain `async fn` returning the owned response is the form the generated trait \
              documents; the refined signature isn't visible outside this crate"
)]
impl UserService for UserServiceHandler {
    async fn create_user(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, CreateUserRequest>,
    ) -> ServiceResult<CreateUserResponse> {
        let request = request.to_owned_message();
        let id = self
            .users
            .create(&caller(&ctx)?.user, &request.name, &request.password)
            .await?;
        Response::ok(CreateUserResponse {
            id,
            ..Default::default()
        })
    }

    async fn create_user_from_account(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, CreateUserFromAccountRequest>,
    ) -> ServiceResult<CreateUserFromAccountResponse> {
        let by = &caller(&ctx)?.user;
        let created = self
            .users
            .create_from_account(by, request.name, request.email)
            .await;
        if matches!(created, Err(users::Error::LinkingFailed)) {
            return Err(ConnectError::unavailable(
                "the Server couldn't ask the Hub, so no User was created; try again later",
            ));
        }
        Response::ok(CreateUserFromAccountResponse {
            id: created?,
            ..Default::default()
        })
    }

    async fn list_users(
        &self,
        ctx: RequestContext,
        _request: ServiceRequest<'_, ListUsersRequest>,
    ) -> ServiceResult<ListUsersResponse> {
        let users = self.users.list().await.map_err(database_failed)?;
        let caps = self.users.remote_caps().await.map_err(database_failed)?;
        let mut chosen = (self.users.chosen_libraries().await).map_err(database_failed)?;
        let mut maximum_ages = (self.users.maximum_ages().await).map_err(database_failed)?;
        let cannot_sign_in = (self.users.cannot_sign_in().await).map_err(database_failed)?;
        let mut avatar_urls = self.avatars.urls().await.map_err(database_failed)?;
        let signer = url_signer(&ctx);
        Response::ok(ListUsersResponse {
            users: (users.into_iter())
                .map(|user| proto::User {
                    avatar_url: signed_by(signer, avatar_urls.remove(&user.id).unwrap_or_default()),
                    remote_playback_limit: limit_to_proto(caps.get(&user.id).copied()).into(),
                    library_access: (chosen.remove(&user.id))
                        .map(|chosen| proto::LibraryAccess {
                            library_ids: chosen.into_iter().collect(),
                            ..Default::default()
                        })
                        .into(),
                    maximum_age: (maximum_ages.remove(&user.id))
                        .and_then(|max| {
                            Some(proto::MaximumAge {
                                age: max.age?,
                                allow_unrated: max.allow_unrated,
                                ..Default::default()
                            })
                        })
                        .into(),
                    ..user_to_proto(user)
                })
                .collect(),
            cannot_sign_in_user_ids: cannot_sign_in,
            ..Default::default()
        })
    }

    async fn set_permissions(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, SetPermissionsRequest>,
    ) -> ServiceResult<SetPermissionsResponse> {
        let request = request.to_owned_message();
        let permissions = permissions_from_proto(request.permissions)?;
        let cap = cap_from_proto(request.remote_playback_limit)?;
        self.users
            .set_permissions(&caller(&ctx)?.user, request.user_id, permissions, cap)
            .await?;
        Response::ok(SetPermissionsResponse::default())
    }

    async fn set_library_access(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, SetLibraryAccessRequest>,
    ) -> ServiceResult<SetLibraryAccessResponse> {
        let request = request.to_owned_message();
        let access = (request.library_access.into_option()).map_or(LibraryAccess::All, |chosen| {
            LibraryAccess::Only(chosen.library_ids.into_iter().collect())
        });
        (self.users)
            .set_library_access(&caller(&ctx)?.user, request.user_id, access)
            .await?;
        Response::ok(SetLibraryAccessResponse::default())
    }

    async fn set_maximum_age(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, SetMaximumAgeRequest>,
    ) -> ServiceResult<SetMaximumAgeResponse> {
        let request = request.to_owned_message();
        let max = (request.maximum_age.into_option()).map_or_else(MaximumAge::default, |max| {
            MaximumAge {
                age: Some(max.age),
                allow_unrated: max.allow_unrated,
            }
        });
        (self.users)
            .set_maximum_age(&caller(&ctx)?.user, request.user_id, max)
            .await?;
        Response::ok(SetMaximumAgeResponse::default())
    }

    async fn delete_user(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, DeleteUserRequest>,
    ) -> ServiceResult<DeleteUserResponse> {
        let by = caller(&ctx)?.user.clone();
        let user = request.user_id;
        let (users, avatars, linking) = (
            self.users.clone(),
            self.avatars.clone(),
            self.linking.clone(),
        );
        // The delete commits even if the client goes, so the Hub must hear of it too (ADR 0029).
        tokio::spawn(
            async move {
                users.delete_with_avatar(&avatars, &by, user).await?;
                linking.unlink_deleted_user(user);
                Ok::<_, users::Error>(())
            }
            .in_current_span(),
        )
        .await
        .map_err(users::Error::Panicked)??;
        self.signed_out_if_last(&ctx).await
    }

    async fn list_devices(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, ListDevicesRequest>,
    ) -> ServiceResult<ListDevicesResponse> {
        let caller = caller(&ctx)?;
        let owner = user_asked_about(caller, request.user_id)?;
        let devices = self
            .users
            .devices(owner)
            .await
            .map_err(database_failed)?
            .ok_or(users::Error::NoSuchUser)?;
        let current = caller.device.id;
        Response::ok(ListDevicesResponse {
            devices: devices
                .into_iter()
                .map(|device| {
                    let is_current = device.id == current;
                    device_to_proto(device, is_current)
                })
                .collect(),
            ..Default::default()
        })
    }

    async fn revoke_device(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, RevokeDeviceRequest>,
    ) -> ServiceResult<RevokeDeviceResponse> {
        let caller = caller(&ctx)?;
        let owner = user_asked_about(caller, request.user_id)?;
        self.users
            .revoke(&caller.user, owner, request.device_id)
            .await?;
        self.signed_out_if_last(&ctx).await
    }

    async fn change_password(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, ChangePasswordRequest>,
    ) -> ServiceResult<ChangePasswordResponse> {
        let request = request.to_owned_message();
        self.users
            .change_password(caller(&ctx)?, &request.new_password)
            .await?;
        Response::ok(ChangePasswordResponse::default())
    }

    async fn reset_password(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, ResetPasswordRequest>,
    ) -> ServiceResult<ResetPasswordResponse> {
        let request = request.to_owned_message();
        let caller = caller(&ctx)?;
        // Resetting would sign out the calling Device too; `ChangePassword` keeps it.
        if request.user_id == caller.user.id {
            return Err(refuse(
                RefusalReason::REFUSAL_REASON_OWN_PASSWORD_RESET,
                "change your own password with ChangePassword",
            )
            .field("user_id")
            .into());
        }
        self.users
            .reset_password(&caller.user, request.user_id, &request.new_password)
            .await?;
        Response::ok(ResetPasswordResponse::default())
    }

    async fn get_default_permissions(
        &self,
        _ctx: RequestContext,
        _request: ServiceRequest<'_, GetDefaultPermissionsRequest>,
    ) -> ServiceResult<GetDefaultPermissionsResponse> {
        let (permissions, cap) = self
            .users
            .default_permissions()
            .await
            .map_err(database_failed)?;
        Response::ok(GetDefaultPermissionsResponse {
            permissions: permissions_to_proto(permissions),
            remote_playback_limit: limit_to_proto(cap).into(),
            ..Default::default()
        })
    }

    async fn set_default_permissions(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, SetDefaultPermissionsRequest>,
    ) -> ServiceResult<SetDefaultPermissionsResponse> {
        let request = request.to_owned_message();
        let permissions = permissions_from_proto(request.permissions)?;
        let cap = cap_from_proto(request.remote_playback_limit)?;
        self.users
            .set_default_permissions(&caller(&ctx)?.user, permissions, cap)
            .await?;
        Response::ok(SetDefaultPermissionsResponse::default())
    }

    async fn create_invite(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, CreateInviteRequest>,
    ) -> ServiceResult<CreateInviteResponse> {
        let request = request.to_owned_message();
        let permissions = permissions_from_proto(request.permissions)?;
        // Read before the Invite is made, so one made always gets its link.
        let link_base = self.server_url.link("invite").ok_or_else(|| {
            refuse(
                RefusalReason::REFUSAL_REASON_SERVER_URL_REQUIRED,
                "set the Server URL first, so an Invite has a link",
            )
        })?;
        let created = self
            .users
            .create_invite(&caller(&ctx)?.user, &request.note, permissions)
            .await?;
        Response::ok(CreateInviteResponse {
            invite: invite_to_proto(created.invite).into(),
            url: format!("{link_base}/{}", created.token),
            ..Default::default()
        })
    }

    async fn list_invites(
        &self,
        _ctx: RequestContext,
        _request: ServiceRequest<'_, ListInvitesRequest>,
    ) -> ServiceResult<ListInvitesResponse> {
        let invites = self.users.invites().await.map_err(database_failed)?;
        Response::ok(ListInvitesResponse {
            invites: invites.into_iter().map(invite_to_proto).collect(),
            server_url_set: self.server_url.link("invite").is_some(),
            ..Default::default()
        })
    }

    async fn revoke_invite(
        &self,
        _ctx: RequestContext,
        request: ServiceRequest<'_, RevokeInviteRequest>,
    ) -> ServiceResult<RevokeInviteResponse> {
        self.users.revoke_invite(request.invite_id).await?;
        Response::ok(RevokeInviteResponse::default())
    }

    async fn list_plugin_connections(
        &self,
        ctx: RequestContext,
        _request: ServiceRequest<'_, ListPluginConnectionsRequest>,
    ) -> ServiceResult<ListPluginConnectionsResponse> {
        let listed = self
            .connections
            .list(caller(&ctx)?.user.id)
            .await
            .map_err(database_failed)?;
        let connection = |(plugin, state): (PluginId, connections::State)| PluginConnection {
            plugin_id: plugin.to_string(),
            state: match state {
                connections::State::NotConnected => {
                    PluginConnectionState::PLUGIN_CONNECTION_STATE_NOT_CONNECTED
                }
                connections::State::Waiting => {
                    PluginConnectionState::PLUGIN_CONNECTION_STATE_WAITING
                }
                connections::State::Connected => {
                    PluginConnectionState::PLUGIN_CONNECTION_STATE_CONNECTED
                }
            }
            .into(),
            ..Default::default()
        };
        Response::ok(ListPluginConnectionsResponse {
            connections: listed.into_iter().map(connection).collect(),
            ..Default::default()
        })
    }

    async fn start_plugin_connection(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, StartPluginConnectionRequest>,
    ) -> ServiceResult<StartPluginConnectionResponse> {
        let plugin = PluginId::from(request.plugin_id.to_owned());
        let url = match self.connections.start(caller(&ctx)?.user.id, &plugin).await {
            Ok(url) => url,
            Err(connections::StartError::NoConnector) => {
                return Err(refuse(
                    RefusalReason::REFUSAL_REASON_PLUGIN_NOT_FOUND,
                    format!("no enabled Plugin {plugin} connects Users"),
                )
                .field("plugin_id")
                .param("pluginId", &plugin)
                .into());
            }
            Err(err) => {
                tracing::error!(%plugin, "starting a Plugin Connection failed: {err}");
                return Err(ConnectError::unavailable(
                    "the Plugin couldn't make the link",
                ));
            }
        };
        Response::ok(StartPluginConnectionResponse {
            url,
            ..Default::default()
        })
    }

    async fn delete_plugin_connection(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, DeletePluginConnectionRequest>,
    ) -> ServiceResult<DeletePluginConnectionResponse> {
        let plugin = PluginId::from(request.plugin_id.to_owned());
        self.connections
            .delete(caller(&ctx)?.user.id, plugin)
            .await
            .map_err(database_failed)?;
        Response::ok(DeletePluginConnectionResponse::default())
    }

    async fn list_personal_settings(
        &self,
        ctx: RequestContext,
        _request: ServiceRequest<'_, ListPersonalSettingsRequest>,
    ) -> ServiceResult<ListPersonalSettingsResponse> {
        let user = caller(&ctx)?.user.id;
        personal_settings::list(&self.plugin_settings, &self.plugin_logos, user, &ctx).await
    }

    async fn update_personal_settings(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, UpdatePersonalSettingsRequest>,
    ) -> ServiceResult<UpdatePersonalSettingsResponse> {
        let request = request.to_owned_message();
        let user = caller(&ctx)?.user.id;
        let id = PluginId::from(request.plugin_id);
        let sent = settings_from_proto(&request.settings);
        let saved = self
            .plugin_settings
            .save_personal(user, &id, sent)
            .await
            .map_err(change_refused)?;
        Response::ok(UpdatePersonalSettingsResponse {
            plugin: personal_to_proto(&self.plugin_logos, saved, &ctx)
                .await
                .into(),
            ..Default::default()
        })
    }

    async fn delete_personal_settings(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, DeletePersonalSettingsRequest>,
    ) -> ServiceResult<DeletePersonalSettingsResponse> {
        let plugin = PluginId::from(request.plugin_id.to_owned());
        self.plugin_settings
            .delete_personal(caller(&ctx)?.user.id, &plugin)
            .await
            .map_err(database_failed)?;
        Response::ok(DeletePersonalSettingsResponse::default())
    }

    async fn start_watch_sync_link(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, StartWatchSyncLinkRequest>,
    ) -> ServiceResult<StartWatchSyncLinkResponse> {
        caller(&ctx)?;
        personal_settings::start_watch_sync_link(&self.plugin_settings, request.plugin_id).await
    }

    async fn poll_watch_sync_link(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, PollWatchSyncLinkRequest>,
    ) -> ServiceResult<PollWatchSyncLinkResponse> {
        let user = caller(&ctx)?.user.id;
        let (plugin, device_code) = (request.plugin_id, request.device_code);
        personal_settings::poll_watch_sync_link(&self.plugin_settings, user, plugin, device_code)
            .await
    }

    async fn list_notification_preferences(
        &self,
        ctx: RequestContext,
        _request: ServiceRequest<'_, ListNotificationPreferencesRequest>,
    ) -> ServiceResult<ListNotificationPreferencesResponse> {
        let preferences = notification_preferences_of(&self.db, &caller(&ctx)?.user)
            .await
            .map_err(database_failed)?
            .into_iter()
            .map(|(kind, on)| NotificationPreference {
                kind: kind.into(),
                on,
                ..Default::default()
            })
            .collect();
        Response::ok(ListNotificationPreferencesResponse {
            preferences,
            ..Default::default()
        })
    }

    async fn set_notification_preference(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, SetNotificationPreferenceRequest>,
    ) -> ServiceResult<SetNotificationPreferenceResponse> {
        let request = request.to_owned_message();
        let kind = match request.kind {
            EnumValue::Known(NotificationKind::Unspecified) | EnumValue::Unknown(_) => {
                return Err(unknown_enum_value(
                    "kind",
                    "the kind must be one the Server knows",
                ));
            }
            EnumValue::Known(kind) => kind,
        };
        set_notification_preference(&self.db, caller(&ctx)?.user.id, kind, request.on)
            .await
            .map_err(database_failed)?;
        Response::ok(SetNotificationPreferenceResponse::default())
    }

    async fn get_home_layout(
        &self,
        ctx: RequestContext,
        _request: ServiceRequest<'_, GetHomeLayoutRequest>,
    ) -> ServiceResult<GetHomeLayoutResponse> {
        let layout = self.home_layouts.of(&caller(&ctx)?.user).await;
        Response::ok(GetHomeLayoutResponse {
            layout: home_layout_to_proto(layout.map_err(home_layout_refused)?).into(),
            ..Default::default()
        })
    }

    async fn set_home_layout(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, SetHomeLayoutRequest>,
    ) -> ServiceResult<SetHomeLayoutResponse> {
        let reader = &caller(&ctx)?.user;
        let layout = request.to_owned_message().layout.into_option();
        let featured_hidden = layout.as_ref().and_then(|layout| layout.featured_hidden);
        let asked = AskedHomeLayout {
            featured_shown: featured_hidden.map(|hidden| !hidden),
            rows: home_layout_from_proto(layout)?.rows,
        };
        let saved = self.home_layouts.save(reader, asked).await;
        Response::ok(SetHomeLayoutResponse {
            layout: home_layout_to_proto(saved.map_err(home_layout_refused)?).into(),
            ..Default::default()
        })
    }

    async fn reorder_home_rows(
        &self,
        ctx: RequestContext,
        request: ServiceRequest<'_, ReorderHomeRowsRequest>,
    ) -> ServiceResult<ReorderHomeRowsResponse> {
        let reader = &caller(&ctx)?.user;
        let asked = (request.to_owned_message().rows.iter())
            .map(|row| home_row_from_proto(row, "rows"))
            .collect::<Result<Vec<_>, _>>()?;
        let reordered = self.home_layouts.reorder(reader, &asked).await;
        Response::ok(ReorderHomeRowsResponse {
            layout: home_layout_to_proto(reordered.map_err(home_layout_refused)?).into(),
            ..Default::default()
        })
    }

    async fn reset_home_layout(
        &self,
        ctx: RequestContext,
        _request: ServiceRequest<'_, ResetHomeLayoutRequest>,
    ) -> ServiceResult<ResetHomeLayoutResponse> {
        (UserHomeLayout::reset(&self.db, caller(&ctx)?.user.id).await).map_err(database_failed)?;
        Response::ok(ResetHomeLayoutResponse::default())
    }

    async fn get_user_link(
        &self,
        ctx: RequestContext,
        _request: ServiceRequest<'_, GetUserLinkRequest>,
    ) -> ServiceResult<GetUserLinkResponse> {
        let user = &caller(&ctx)?.user;
        server_link::get_user(&self.linking, user).await
    }

    async fn start_user_link(
        &self,
        ctx: RequestContext,
        _request: ServiceRequest<'_, StartUserLinkRequest>,
    ) -> ServiceResult<StartUserLinkResponse> {
        let user = &caller(&ctx)?.user;
        server_link::start_user(&self.linking, user).await
    }

    async fn unlink_user(
        &self,
        ctx: RequestContext,
        _request: ServiceRequest<'_, UnlinkUserRequest>,
    ) -> ServiceResult<UnlinkUserResponse> {
        self.users.unlink(caller(&ctx)?.user.id).await?;
        Response::ok(UnlinkUserResponse::default())
    }
}

impl UserServiceHandler {
    /// The response to a call that may have signed a User out of the calling Device: a cookie
    /// session has its cookie cleared only once the Device's last User is gone (ADR 0106).
    async fn signed_out_if_last<M: Default>(&self, ctx: &RequestContext) -> ServiceResult<M> {
        let still_signed_in = self.users.device_exists(calling_device(ctx)?.id).await;
        Ok(if still_signed_in.map_err(database_failed)? {
            Response::new(M::default())
        } else {
            signed_out(M::default(), ctx)
        })
    }
}

/// The User `caller` asks about with `user_id`, such as whose Devices to list: their own if it's
/// unset. Only a User who manages Users may ask about another User. Anyone else who does gets
/// `not_found`, as for a User who doesn't exist, so they can't learn which IDs do.
pub(super) fn user_asked_about(caller: &Caller, user_id: Option<i64>) -> Result<i64, ConnectError> {
    match user_id {
        None => Ok(caller.user.id),
        Some(id)
            if id == caller.user.id || caller.user.permissions.allow(Permission::ManageUsers) =>
        {
            Ok(id)
        }
        Some(_) => Err(users::Error::NoSuchUser.into()),
    }
}

fn permissions_from_proto(
    permissions: Vec<EnumValue<Permission>>,
) -> Result<Permissions, ConnectError> {
    permissions
        .into_iter()
        .map(|permission| match permission {
            EnumValue::Known(Permission::Unspecified) | EnumValue::Unknown(_) => {
                Err(unknown_enum_value(
                    "permissions",
                    "every Permission must be one the Server knows",
                ))
            }
            EnumValue::Known(permission) => Ok(permission),
        })
        .collect()
}

fn permissions_to_proto(permissions: Permissions) -> Vec<EnumValue<Permission>> {
    permissions.iter().map(EnumValue::from).collect()
}

pub(super) fn user_to_proto(user: User) -> proto::User {
    proto::User {
        id: user.id,
        name: user.name,
        permissions: permissions_to_proto(user.permissions),
        created_at: user.created_at,
        ..Default::default()
    }
}

fn invite_to_proto(invite: users::Invite) -> proto::Invite {
    proto::Invite {
        id: invite.id,
        note: invite.note,
        creator_name: invite.creator_name,
        permissions: permissions_to_proto(invite.permissions),
        created_at: invite.created_at,
        expires_at: invite.expires_at,
        ..Default::default()
    }
}

/// A Device as clients see it, where `is_current` says whether it is the one calling.
pub(super) fn device_to_proto(device: users::Device, is_current: bool) -> proto::Device {
    proto::Device {
        id: device.id,
        name: device.name,
        created_at: device.created_at,
        last_seen_at: device.last_seen_at,
        is_current,
        ..Default::default()
    }
}
