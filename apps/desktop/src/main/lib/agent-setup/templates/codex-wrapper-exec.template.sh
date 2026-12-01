# Codex exposes completion notifications via notify.
# For per-prompt Start notifications and permission requests, watch the TUI
# session log for task_started/exec_command_begin and *_approval_request events.
if [ -n "$SUBSUPERSET_TAB_ID" ] && [ -f "{{NOTIFY_PATH}}" ]; then
  export CODEX_TUI_RECORD_SESSION=1
  if [ -z "$CODEX_TUI_SESSION_LOG_PATH" ]; then
    _subsuperset_codex_ts="$(date +%s 2>/dev/null || echo "$$")"
    export CODEX_TUI_SESSION_LOG_PATH="${TMPDIR:-/tmp}/subsuperset-codex-session-$$_${_subsuperset_codex_ts}.jsonl"
  fi

  (
    _subsuperset_log="$CODEX_TUI_SESSION_LOG_PATH"
    _subsuperset_notify="{{NOTIFY_PATH}}"
    _subsuperset_last_turn_id=""
    _subsuperset_last_approval_id=""
    _subsuperset_last_exec_call_id=""
    _subsuperset_approval_fallback_seq=0

    _subsuperset_emit_event() {
      _subsuperset_event="$1"
      _subsuperset_payload=$(printf '{"hook_event_name":"%s"}' "$_subsuperset_event")
      bash "$_subsuperset_notify" "$_subsuperset_payload" >/dev/null 2>&1 || true
    }

    # Wait briefly for codex to create the session log.
    _subsuperset_i=0
    while [ ! -f "$_subsuperset_log" ] && [ "$_subsuperset_i" -lt 200 ]; do
      _subsuperset_i=$((_subsuperset_i + 1))
      sleep 0.05
    done
    if [ ! -f "$_subsuperset_log" ]; then
      exit 0
    fi

    tail -n 0 -F "$_subsuperset_log" 2>/dev/null | while IFS= read -r _subsuperset_line; do
      case "$_subsuperset_line" in
        *'"dir":"to_tui"'*'"kind":"codex_event"'*'"msg":{"type":"task_started"'*)
          _subsuperset_turn_id=$(printf '%s\n' "$_subsuperset_line" | awk -F'"turn_id":"' 'NF > 1 { sub(/".*/, "", $2); print $2; exit }')
          [ -n "$_subsuperset_turn_id" ] || _subsuperset_turn_id="task_started"
          if [ "$_subsuperset_turn_id" != "$_subsuperset_last_turn_id" ]; then
            _subsuperset_last_turn_id="$_subsuperset_turn_id"
            _subsuperset_emit_event "Start"
          fi
          ;;
        *'"dir":"to_tui"'*'"kind":"codex_event"'*'"msg":{"type":"'*'_approval_request"'*)
          _subsuperset_approval_id=$(printf '%s\n' "$_subsuperset_line" | awk -F'"id":"' 'NF > 1 { sub(/".*/, "", $2); print $2; exit }')
          [ -n "$_subsuperset_approval_id" ] || _subsuperset_approval_id=$(printf '%s\n' "$_subsuperset_line" | awk -F'"approval_id":"' 'NF > 1 { sub(/".*/, "", $2); print $2; exit }')
          [ -n "$_subsuperset_approval_id" ] || _subsuperset_approval_id=$(printf '%s\n' "$_subsuperset_line" | awk -F'"call_id":"' 'NF > 1 { sub(/".*/, "", $2); print $2; exit }')
          if [ -z "$_subsuperset_approval_id" ]; then
            _subsuperset_approval_fallback_seq=$((_subsuperset_approval_fallback_seq + 1))
            _subsuperset_approval_id="approval_request_${_subsuperset_approval_fallback_seq}"
          fi
          if [ "$_subsuperset_approval_id" != "$_subsuperset_last_approval_id" ]; then
            _subsuperset_last_approval_id="$_subsuperset_approval_id"
            _subsuperset_emit_event "PermissionRequest"
          fi
          ;;
        *'"dir":"to_tui"'*'"kind":"codex_event"'*'"msg":{"type":"exec_command_begin"'*)
          _subsuperset_exec_call_id=$(printf '%s\n' "$_subsuperset_line" | awk -F'"call_id":"' 'NF > 1 { sub(/".*/, "", $2); print $2; exit }')
          if [ -n "$_subsuperset_exec_call_id" ]; then
            if [ "$_subsuperset_exec_call_id" != "$_subsuperset_last_exec_call_id" ]; then
              _subsuperset_last_exec_call_id="$_subsuperset_exec_call_id"
              _subsuperset_emit_event "Start"
            fi
          else
            _subsuperset_emit_event "Start"
          fi
          ;;
      esac
    done
  ) &
  SUBSUPERSET_CODEX_START_WATCHER_PID=$!
fi

"$REAL_BIN" --enable codex_hooks -c 'notify=["bash","{{NOTIFY_PATH}}"]' "$@"
SUBSUPERSET_CODEX_STATUS=$?

if [ -n "$SUBSUPERSET_CODEX_START_WATCHER_PID" ]; then
  kill "$SUBSUPERSET_CODEX_START_WATCHER_PID" >/dev/null 2>&1 || true
  wait "$SUBSUPERSET_CODEX_START_WATCHER_PID" 2>/dev/null || true
fi

exit "$SUBSUPERSET_CODEX_STATUS"
