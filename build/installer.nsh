!macro customInit
  ; Ensure any running instance of ProScreen Annotator is closed before removing the previous install
  nsExec::Exec 'taskkill /F /IM "ProScreen Annotator.exe" /T'
  Sleep 400
!macroend

!macro customUnInit
  ; Ensure any running instance is closed during uninstall/upgrade
  nsExec::Exec 'taskkill /F /IM "ProScreen Annotator.exe" /T'
  Sleep 400
!macroend

