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
