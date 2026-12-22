{{- define "golden-path.labels" -}}
app.kubernetes.io/name: golden-path
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | trunc 63 | trimSuffix "-" }}
{{- end }}

{{- define "golden-path.selector" -}}
app.kubernetes.io/name: golden-path
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{- /* A Service name must start with a letter and has no dots; a release name may differ. */}}
{{- define "golden-path.name" -}}
{{- $name := .Release.Name | replace "." "-" }}
{{- if regexMatch "^[a-z]" $name }}{{ $name }}{{ else }}{{ printf "game-%s" $name }}{{ end }}
{{- end }}
