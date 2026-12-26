version 17
args first last
if `last'!=2025 exit 198
do replication/stata/survey_bridge.do surveyControls
