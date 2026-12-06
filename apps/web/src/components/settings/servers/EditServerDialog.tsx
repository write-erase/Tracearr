import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2 } from 'lucide-react';
import {
  SERVER_COLOR_PALETTE,
  SERVER_PROFILES,
  canHaveDispatcharrRelayUsers,
  joinDispatcharrUsers,
  pickServerColor,
  serverLocationsSchema,
  splitDispatcharrUsers,
} from '@tracearr/shared';
import type { Server, ServerUpdateTrack } from '@tracearr/shared';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldTitle } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ColorSwatchPicker } from '@/components/settings/shared/ColorSwatchPicker';
import { PlexServerSelector } from '@/components/auth/PlexServerSelector';
import { api } from '@/lib/api';
import { holdsApiKey } from '@/lib/serverType';
import { cn } from '@/lib/utils';
import {
  usePlexServerConnections,
  useServerLocations,
  useUpdateServerLocations,
} from '@/hooks/queries';
import { useSiloPairing } from '@/hooks/queries/useSiloPairing';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  API_KEY_HELP,
  PUBLIC_URL_PLACEHOLDER,
  SERVER_URL_PLACEHOLDER,
  SiloPairingPanel,
} from './AddServerFields';
import { SERVER_DIALOG_CONTENT_CLASS } from './dialogClasses';
import { ChannelsDvrCheckPanel } from './ChannelsDvrCheckPanel';
import { DispatcharrUserField } from './DispatcharrUserField';
import { DispatcharrFields, emptyDispatcharrForm } from './DispatcharrFields';
import { ServerLocationEditor } from './ServerLocationEditor';
import { draftsKey, toDrafts, toEntries, type LocationDraft } from './serverLocationDrafts';

const SERVER_COLOR_OPTIONS = SERVER_COLOR_PALETTE.map((preset) => ({
  id: preset.hex,
  name: preset.label,
  hex: preset.hex,
}));

/** Only the fields that changed; a null publicUrl clears the address. */
export interface ServerPatch {
  name?: string;
  url?: string;
  clientIdentifier?: string;
  color?: string | null;
  publicUrl?: string | null;
  token?: string;
  username?: string;
  password?: string;
  ignoreAnonymousStreams?: boolean;
  apiKey?: string;
  updateTrack?: ServerUpdateTrack;
  dispatcharrUser?: string | null;
}

/**
 * A new Silo key by code first, the pasted key field under it. Mounted only while the dialog is
 * open, so closing the dialog cancels a code still waiting.
 */
function SiloKeySection({
  serverId,
  locked,
  apiKeyField,
}: {
  serverId: string;
  locked: boolean;
  apiKeyField: ReactNode;
}) {
  const { t } = useTranslation(['settings', 'common']);
  const queryClient = useQueryClient();
  const pairing = useSiloPairing();
  const [pasteKey, setPasteKey] = useState(false);
  const rekeyed = pairing.check?.status === 'rekeyed' ? pairing.check : null;

  useEffect(() => {
    if (rekeyed) void queryClient.invalidateQueries({ queryKey: ['servers', 'list'] });
  }, [rekeyed, queryClient]);

  return (
    <>
      <Field>
        <FieldTitle>{t('common:labels.apiKey')}</FieldTitle>
        {rekeyed ? (
          <Alert>
            <CheckCircle2 />
            <AlertDescription>
              <p>{t('servers.pairing.rekeyed')}</p>
              {rekeyed.oldKeyLeft && <p>{t('servers.pairing.oldKeyLeft')}</p>}
            </AlertDescription>
          </Alert>
        ) : (
          <SiloPairingPanel
            pairing={pairing}
            startLabel={t('servers.pairing.getNewKey')}
            onStart={() => pairing.start({ purpose: 'rekey', serverId })}
            disabled={locked}
          />
        )}
        {locked && <FieldDescription>{t('servers.resumeFirst')}</FieldDescription>}
        {!pasteKey && (
          <Button
            variant="link"
            className="h-auto self-start p-0"
            onClick={() => {
              pairing.cancel();
              setPasteKey(true);
            }}
          >
            {t('servers.pairing.useApiKey')}
          </Button>
        )}
      </Field>
      {pasteKey && apiKeyField}
    </>
  );
}

export function EditServerDialog({
  server,
  servers,
  onClose,
  onUpdate,
  isUpdating,
}: {
  server: Server | null;
  servers: Server[];
  onClose: () => void;
  onUpdate: (patch: ServerPatch) => void;
  isUpdating: boolean;
}) {
  const { t } = useTranslation(['settings', 'common', 'pages']);
  const focusHandlers = useRestoreFocus();
  const [editName, setEditName] = useState('');
  const [manualUrl, setManualUrl] = useState('');
  const [manualPublicUrl, setManualPublicUrl] = useState('');
  const [editApiKey, setEditApiKey] = useState('');
  const [editColor, setEditColor] = useState<string>(SERVER_COLOR_OPTIONS[3]?.hex ?? '#3B82F6');
  const [editUpdateTrack, setEditUpdateTrack] = useState<ServerUpdateTrack>('auto');
  const [editDispatcharrUsers, setEditDispatcharrUsers] = useState<string[]>([]);
  const [seededServer, setSeededServer] = useState<Server | null>(null);
  const isDispatcharr = server?.type === 'dispatcharr';
  const isChannelsDvr = server?.type === 'channels_dvr';
  // Every server but Dispatcharr can name the Dispatcharr users it signs in as (fork)
  const canNameDispatcharrUsers = !!server && canHaveDispatcharrRelayUsers(server.type);
  const [dispatcharr, setDispatcharr] = useState(emptyDispatcharrForm);
  const plexOAuth = !!server && SERVER_PROFILES[server.type].addServerAuth === 'plexOAuth';
  const locked = !!server?.historicalAt;
  const {
    data: locationData,
    isFetchedAfterMount: locationsFetched,
    isError: locationsFailed,
  } = useServerLocations(server?.id);
  const updateLocations = useUpdateServerLocations();
  const [drafts, setDrafts] = useState<LocationDraft[]>([]);
  const [locationBaseline, setLocationBaseline] = useState('');
  const [locationsSeededFor, setLocationsSeededFor] = useState<string | null>(null);

  const { data: connectionsData, isLoading: isLoadingConnections } = usePlexServerConnections(
    plexOAuth && !locked ? server?.id : undefined
  );

  // Re-seed from the server prop each time the dialog opens for one, rather than in an
  // effect: an effect keyed on `servers` would also re-seed (discarding in-progress edits)
  // whenever the server list refetches in the background while the dialog is open.
  if (server !== seededServer) {
    setSeededServer(server);
    setLocationsSeededFor(null);
    if (server) {
      setEditName(server.name);
      setManualUrl(server.url);
      setManualPublicUrl(server.publicUrl ?? '');
      setDispatcharr({
        ...emptyDispatcharrForm(),
        mode: server.dispatcharrAuthMode ?? 'token',
        ignoreAnonymousStreams: server.ignoreAnonymousStreams ?? true,
      });
      setEditApiKey('');
      setEditUpdateTrack(server.updateTrack ?? 'auto');
      setEditDispatcharrUsers(splitDispatcharrUsers(server.dispatcharrUser));
      const otherColors = servers.filter((s) => s.id !== server.id).map((s) => s.color);
      setEditColor(server.color ?? pickServerColor(server.type, otherColors));
    }
  }

  // Seeded once per open, like the fields above: a background refetch must not discard edits.
  if (
    server &&
    locationData &&
    locationsFetched &&
    !locationsFailed &&
    locationsSeededFor !== server.id
  ) {
    const seeded = toDrafts(locationData.entries);
    setLocationsSeededFor(server.id);
    setDrafts(seeded);
    setLocationBaseline(draftsKey(seeded));
  }

  const locationsSeeded = server !== null && locationsSeededFor === server.id;
  const locationEntries = toEntries(drafts);
  const locationIssue = locationEntries
    ? serverLocationsSchema.safeParse({ entries: locationEntries }).error?.issues[0]?.message
    : undefined;
  const locationError = !locationEntries
    ? t('servers.location.incomplete')
    : (locationIssue ?? null);
  const hasLocationChange = locationsSeeded && draftsKey(drafts) !== locationBaseline;

  const hasNameChange = server ? editName.trim() !== server.name : false;
  const hasUrlChange = server && !locked ? manualUrl.trim() !== server.url : false;
  const hasPublicUrlChange =
    server && holdsApiKey(server.type)
      ? manualPublicUrl.trim() !== (server.publicUrl ?? '')
      : false;
  const hasColorChange = server ? editColor !== (server.color ?? '') : false;
  const hasAuthChange =
    isDispatcharr &&
    (dispatcharr.mode !== (server?.dispatcharrAuthMode ?? 'token') ||
      Boolean(dispatcharr.token.trim() || dispatcharr.username.trim() || dispatcharr.password));
  const hasAnonymousChange =
    isDispatcharr &&
    dispatcharr.ignoreAnonymousStreams !== (server?.ignoreAnonymousStreams ?? true);
  const authValid =
    !hasAuthChange ||
    (dispatcharr.mode === 'token'
      ? Boolean(dispatcharr.token.trim())
      : Boolean(dispatcharr.username.trim()) && Boolean(dispatcharr.password));
  const hasApiKeyChange =
    server && holdsApiKey(server.type) && !locked ? editApiKey.trim().length > 0 : false;
  const hasUpdateTrackChange = isChannelsDvr && editUpdateTrack !== (server?.updateTrack ?? 'auto');
  // Only a Dispatcharr server in Tracearr has streams to hide, so the field needs one.
  const hasDispatcharr = servers.some((s) => s.type === 'dispatcharr');
  const hasDispatcharrUserChange =
    canNameDispatcharrUsers &&
    joinDispatcharrUsers(editDispatcharrUsers) !==
      joinDispatcharrUsers(splitDispatcharrUsers(server?.dispatcharrUser));
  const hasServerChange =
    hasDispatcharrUserChange ||
    hasUpdateTrackChange ||
    hasNameChange ||
    hasUrlChange ||
    hasPublicUrlChange ||
    hasColorChange ||
    hasApiKeyChange ||
    hasAuthChange ||
    hasAnonymousChange;
  const canSave =
    (hasServerChange || hasLocationChange) &&
    authValid &&
    editName.trim().length > 0 &&
    (!hasLocationChange || locationError === null);
  const isSaving = isUpdating || updateLocations.isPending;

  if (!server) return null;

  const siloPairing = SERVER_PROFILES[server.type].addServerAuth === 'siloPairing';
  const apiKeyField = holdsApiKey(server.type) && (
    <Field>
      <FieldLabel htmlFor="edit-api-key">{t('common:labels.apiKey')}</FieldLabel>
      <Input
        id="edit-api-key"
        type="password"
        autoComplete="off"
        value={editApiKey}
        onChange={(e) => setEditApiKey(e.target.value)}
        placeholder={t('servers.apiKeyKeepCurrent')}
        disabled={locked}
      />
      <FieldDescription>
        {locked ? t('servers.resumeFirst') : t(API_KEY_HELP[server.type])}
      </FieldDescription>
    </Field>
  );

  const saveLocations = async () => {
    if (!hasLocationChange) return true;
    if (!locationEntries || locationError !== null) return false;
    const savedKey = draftsKey(drafts);
    try {
      await updateLocations.mutateAsync({ id: server.id, entries: locationEntries });
    } catch {
      return false;
    }
    setLocationBaseline(savedKey);
    return true;
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent
        className={cn(SERVER_DIALOG_CONTENT_CLASS, 'max-h-[calc(100dvh-2rem)] overflow-y-auto')}
        {...focusHandlers}
      >
        <DialogHeader>
          <DialogTitle>{t('servers.editServer')}</DialogTitle>
          <DialogDescription>
            {isChannelsDvr
              ? 'Update the server name, connection URL or which updates to watch for.'
              : t('servers.editServerDesc')}
          </DialogDescription>
        </DialogHeader>

        <FieldGroup className="py-4">
          <Field>
            <FieldLabel htmlFor="edit-name">{t('servers.serverName')}</FieldLabel>
            <Input
              id="edit-name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder={t('servers.plexServerPlaceholder')}
              maxLength={100}
            />
          </Field>

          {plexOAuth && (
            <Field>
              <FieldTitle>{t('servers.serverUrl')}</FieldTitle>
              {isLoadingConnections ? (
                <div className="flex items-center justify-center gap-2 py-4">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span className="text-muted-foreground text-sm">
                    {t('servers.discoveringConnections')}
                  </span>
                </div>
              ) : connectionsData?.server && !locked ? (
                <>
                  <PlexServerSelector
                    servers={[connectionsData.server]}
                    onSelect={async (uri, _name, clientIdentifier) => {
                      if (!(await saveLocations())) return;
                      onUpdate({
                        name: hasNameChange ? editName : undefined,
                        url: uri,
                        clientIdentifier,
                        color: hasColorChange ? editColor : undefined,
                      });
                    }}
                    connecting={isSaving || (hasLocationChange && locationError !== null)}
                    connectingToServer={isUpdating ? server.name : null}
                    onCancel={onClose}
                    showCancel
                    onTestCustomUrl={async (uri) => {
                      const result = await api.auth.testPlexConnection({ uri });
                      return result.connection;
                    }}
                  />
                  {hasNameChange && <FieldDescription>{t('servers.updateHint')}</FieldDescription>}
                </>
              ) : (
                <>
                  <Input
                    id="edit-url"
                    value={manualUrl}
                    onChange={(e) => setManualUrl(e.target.value)}
                    placeholder={t('servers.plexServerUrlPlaceholder')}
                    disabled={locked}
                  />
                  {locked && <FieldDescription>{t('servers.resumeFirst')}</FieldDescription>}
                </>
              )}
            </Field>
          )}
          {!plexOAuth && (
            <>
              <Field>
                <FieldLabel htmlFor="edit-url">{t('servers.serverUrl')}</FieldLabel>
                <Input
                  id="edit-url"
                  value={manualUrl}
                  onChange={(e) => setManualUrl(e.target.value)}
                  placeholder={
                    holdsApiKey(server.type)
                      ? t(SERVER_URL_PLACEHOLDER[server.type])
                      : isChannelsDvr
                        ? 'http://192.168.1.100:8089'
                        : 'http://192.168.1.100:9191'
                  }
                  disabled={locked}
                />
                {locked && <FieldDescription>{t('servers.resumeFirst')}</FieldDescription>}
              </Field>
              {holdsApiKey(server.type) && (
                <>
                  {SERVER_PROFILES[server.type].itemLinks === 'serverAddress' && (
                    <Field>
                      <FieldLabel htmlFor="edit-public-url">{t('servers.publicUrl')}</FieldLabel>
                      <Input
                        id="edit-public-url"
                        value={manualPublicUrl}
                        onChange={(e) => setManualPublicUrl(e.target.value)}
                        placeholder={PUBLIC_URL_PLACEHOLDER[server.type]}
                      />
                      <FieldDescription>{t('servers.publicUrlHint')}</FieldDescription>
                    </Field>
                  )}
                  {siloPairing ? (
                    <SiloKeySection
                      serverId={server.id}
                      locked={locked}
                      apiKeyField={apiKeyField}
                    />
                  ) : (
                    apiKeyField
                  )}
                </>
              )}
            </>
          )}

          {isDispatcharr && (
            <DispatcharrFields value={dispatcharr} onChange={setDispatcharr} editing />
          )}
          {isChannelsDvr && (
            <Field>
              <FieldLabel htmlFor="edit-update-track">
                {t('servers.updateTrack.label', { defaultValue: 'Updates to watch for' })}
              </FieldLabel>
              <Select
                value={editUpdateTrack}
                onValueChange={(value) => setEditUpdateTrack(value as ServerUpdateTrack)}
              >
                <SelectTrigger id="edit-update-track">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">
                    {t('servers.updateTrack.auto', { defaultValue: 'Automatic' })}
                  </SelectItem>
                  <SelectItem value="stable">
                    {t('servers.updateTrack.stable', { defaultValue: 'Stable releases' })}
                  </SelectItem>
                  <SelectItem value="prerelease">
                    {t('servers.updateTrack.prerelease', { defaultValue: 'Pre-releases' })}
                  </SelectItem>
                </SelectContent>
              </Select>
              <FieldDescription>
                {t('servers.updateTrack.hint', {
                  defaultValue:
                    'Automatic follows pre-releases when this server runs one, and stable releases otherwise.',
                })}
              </FieldDescription>
            </Field>
          )}
          {canNameDispatcharrUsers && hasDispatcharr && (
            <Field>
              <FieldLabel htmlFor="edit-dispatcharr-user">
                {t('servers.dispatcharrUser.label')}
              </FieldLabel>
              <DispatcharrUserField
                id="edit-dispatcharr-user"
                value={editDispatcharrUsers}
                onChange={setEditDispatcharrUsers}
              />
              <FieldDescription>
                {isChannelsDvr
                  ? t('servers.dispatcharrUser.hint')
                  : t('servers.dispatcharrUser.hintMediaServer')}
              </FieldDescription>
            </Field>
          )}
          {isChannelsDvr && server && !locked && (
            <ChannelsDvrCheckPanel serverId={server.id} urlChanged={Boolean(hasUrlChange)} />
          )}
          <Field>
            <FieldTitle>{t('servers.serverColor')}</FieldTitle>
            {/* Colors saved before the palette's casing are stored lowercase. */}
            <ColorSwatchPicker
              label={t('servers.serverColor')}
              options={SERVER_COLOR_OPTIONS}
              value={editColor.toUpperCase()}
              onChange={setEditColor}
            />
            <FieldDescription>{t('servers.serverColorDesc')}</FieldDescription>
          </Field>

          {locationsSeeded && (
            <ServerLocationEditor
              drafts={drafts}
              onChange={setDrafts}
              syncPending={locationData?.syncPending ?? false}
              error={drafts.length > 0 ? locationError : null}
            />
          )}
        </FieldGroup>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            {t('common:actions.cancel')}
          </Button>
          <Button
            disabled={isSaving || !canSave}
            onClick={async () => {
              if (!(await saveLocations())) return;
              if (hasServerChange) {
                onUpdate({
                  name: hasNameChange ? editName.trim() : undefined,
                  url: hasUrlChange ? manualUrl.trim() : undefined,
                  color: hasColorChange ? editColor : undefined,
                  publicUrl: hasPublicUrlChange ? manualPublicUrl.trim() || null : undefined,
                  ignoreAnonymousStreams: hasAnonymousChange
                    ? dispatcharr.ignoreAnonymousStreams
                    : undefined,
                  ...(hasAuthChange
                    ? dispatcharr.mode === 'token'
                      ? { token: dispatcharr.token.trim() }
                      : { username: dispatcharr.username.trim(), password: dispatcharr.password }
                    : {}),
                  apiKey: hasApiKeyChange ? editApiKey.trim() : undefined,
                  updateTrack: hasUpdateTrackChange ? editUpdateTrack : undefined,
                  dispatcharrUser: hasDispatcharrUserChange
                    ? joinDispatcharrUsers(editDispatcharrUsers)
                    : undefined,
                });
              } else {
                onClose();
              }
            }}
          >
            {isSaving ? (
              <>
                <Loader2 className="animate-spin" />
                {t('servers.updating')}
              </>
            ) : (
              t('common:actions.update')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
