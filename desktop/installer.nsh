!define CADERNO_PROTOCOL_KEY "Software\Classes\cadernolocal"

!macro customInstall
  WriteRegStr SHCTX "${CADERNO_PROTOCOL_KEY}" "" "URL:Caderno Local"
  WriteRegStr SHCTX "${CADERNO_PROTOCOL_KEY}" "URL Protocol" ""
  WriteRegStr SHCTX "${CADERNO_PROTOCOL_KEY}\DefaultIcon" "" '$\"$INSTDIR\${APP_EXECUTABLE_FILENAME}$\",0'
  WriteRegStr SHCTX "${CADERNO_PROTOCOL_KEY}\shell\open\command" "" '$\"$INSTDIR\${APP_EXECUTABLE_FILENAME}$\" $\"%1$\"'
!macroend

!macro customUnInstall
  ReadRegStr $R0 SHCTX "${CADERNO_PROTOCOL_KEY}\shell\open\command" ""
  ${If} $R0 == '$\"$INSTDIR\${APP_EXECUTABLE_FILENAME}$\" $\"%1$\"'
    DeleteRegKey SHCTX "${CADERNO_PROTOCOL_KEY}"
  ${EndIf}
!macroend
