require 'logger'

# ログファイルのローテーションを設定
access_log_path = Rails.root.join('log', 'access.log')
ACCESS_LOGGER = Logger.new(access_log_path, 'daily')

# ログのフォーマットを設定
ACCESS_LOGGER.formatter = proc do |severity, datetime, progname, msg|
    "#{datetime.strftime('%Y-%m-%d %H:%M:%S')} #{severity}: #{msg}\n"
end