// Runtime cache keys include the current synchronous Ratings publication flow and retry-safe checks.
import {selectiveCompanies} from './selective40.js?v=20261206selective404fix1';
import {installSpoilerGuard} from './spoiler32.js?v=20261207wikicardpaste1';
import {mountAdmin1937} from './admin1937.js?v=20261208ratingsonly2';
import {installShare,incomingLink} from './share.js?v=20116';
import {installGarimpo} from './garimpo.js?v=20261207storegarimpo53';
import {installPartial} from './partial-matches.js?v=20261208cagematchfinalpreview2';
import {installCompleteness,installAuditFilters} from './completeness.js?v=20261205configpaths1';
import {install20} from './jojo20.js?v=2026120401';
import {create_home} from './home.js?v=20261205configpaths1';
import {create_player} from './player.js?v=20261208eventdelete1';
import {create_catalogue} from './catalogue.js?v=20261213pastshowfilter2';
import {create_editor_audit} from './editor-audit.js?v=20261208bilibiliBV2';
import {create_live} from './live.js?v=20261207storegarimpo53';
import {create_account} from './account.js?v=20261209inbox3';
import {create_community} from './community.js?v=20261208cardnotesbutton8';

(function(){'use strict';
const __jojoRuntime={
get rc82CompanyLogo(){return rc82CompanyLogo},
get jojoOpenPrefs(){return jojoOpenPrefs},
get loadTrustedSites(){return loadTrustedSites},
get $(){return $}, set $(v){$=v},
get $companies(){return $companies}, set $companies(v){$companies=v},
get $results(){return $results}, set $results(v){$results=v},
get apply(){return apply}, set apply(v){apply=v},
get applyEventEditRow(){return applyEventEditRow}, set applyEventEditRow(v){applyEventEditRow=v},
get approvedSourcesByEvent(){return approvedSourcesByEvent}, set approvedSourcesByEvent(v){approvedSourcesByEvent=v},
get archivedetail(){return archivedetail}, set archivedetail(v){archivedetail=v},
get archiveDownloadFromDetails(){return archiveDownloadFromDetails}, set archiveDownloadFromDetails(v){archiveDownloadFromDetails=v},
get archiveId(){return archiveId}, set archiveId(v){archiveId=v},
get archiveQueryApi(){return archiveQueryApi}, set archiveQueryApi(v){archiveQueryApi=v},
get bilibiliEmbedUrl(){return bilibiliEmbedUrl}, set bilibiliEmbedUrl(v){bilibiliEmbedUrl=v},
get bilibiliNotice(){return bilibiliNotice}, set bilibiliNotice(v){bilibiliNotice=v},
get cardDateBR(){return cardDateBR}, set cardDateBR(v){cardDateBR=v},
get changeSource(){return changeSource}, set changeSource(v){changeSource=v},
get chronology(){return chronology}, set chronology(v){chronology=v},
get clean(){return clean}, set clean(v){clean=v},
get close(){return close}, set close(v){close=v},
get codes(){return codes}, set codes(v){codes=v},
get editArchivePicker(){return editArchivePicker}, set editArchivePicker(v){editArchivePicker=v},
get editKeyForUrl(){return editKeyForUrl}, set editKeyForUrl(v){editKeyForUrl=v},
get editorBaseForEvent(){return editorBaseForEvent}, set editorBaseForEvent(v){editorBaseForEvent=v},
get editRefreshPreview(){return editRefreshPreview}, set editRefreshPreview(v){editRefreshPreview=v},
get editShowSourceRow(){return editShowSourceRow}, set editShowSourceRow(v){editShowSourceRow=v},
get editSourceKey(){return editSourceKey}, set editSourceKey(v){editSourceKey=v},
get editSourceUrl(){return editSourceUrl}, set editSourceUrl(v){editSourceUrl=v},
get el(){return el}, set el(v){el=v},
get eventEditor(){return eventEditor}, set eventEditor(v){eventEditor=v},
get eventImage(){return eventImage}, set eventImage(v){eventImage=v},
get fetchCompany(){return fetchCompany}, set fetchCompany(v){fetchCompany=v},
get fetchUpdates(){return fetchUpdates}, set fetchUpdates(v){fetchUpdates=v},
get formatSeconds(){return formatSeconds}, set formatSeconds(v){formatSeconds=v},
get https(){return https}, set https(v){https=v},
get isPpv(){return isPpv}, set isPpv(v){isPpv=v},
get isTyping(){return isTyping}, set isTyping(v){isTyping=v},
get JC(){return JC},
get jc181CardsAdmin(){return jc181CardsAdmin}, set jc181CardsAdmin(v){jc181CardsAdmin=v},
get jc181PlayerLayout(){return jc181PlayerLayout}, set jc181PlayerLayout(v){jc181PlayerLayout=v},
get jc182Critic(){return jc182Critic},
get jc182FindCritic(){return jc182FindCritic}, set jc182FindCritic(v){jc182FindCritic=v},
get jc182Meltzer(){return jc182Meltzer}, set jc182Meltzer(v){jc182Meltzer=v},
get jc182Ref(){return jc182Ref}, set jc182Ref(v){jc182Ref=v},
get jcAdmin(){return jcAdmin}, set jcAdmin(v){jcAdmin=v},
get jcAttachChat(){return jcAttachChat}, set jcAttachChat(v){jcAttachChat=v},
get jcButton(){return jcButton}, set jcButton(v){jcButton=v},
get jcCall(){return jcCall}, set jcCall(v){jcCall=v},
get jcCheck(){return jcCheck}, set jcCheck(v){jcCheck=v},
get jcDialog(){return jcDialog}, set jcDialog(v){jcDialog=v},
get jcEditCard(){return jcEditCard}, set jcEditCard(v){jcEditCard=v},
get jcError(){return jcError}, set jcError(v){jcError=v},
get jcExport(){return jcExport}, set jcExport(v){jcExport=v},
get jcField(){return jcField}, set jcField(v){jcField=v},
get jcFlushWatch(){return jcFlushWatch}, set jcFlushWatch(v){jcFlushWatch=v},
get jcFmt(){return jcFmt}, set jcFmt(v){jcFmt=v},
get jcGifCategories(){return jcGifCategories},
get jcGifMessage(){return jcGifMessage}, set jcGifMessage(v){jcGifMessage=v},
get jcGifPicker(){return jcGifPicker}, set jcGifPicker(v){jcGifPicker=v},
get jcMeasure(){return jcMeasure}, set jcMeasure(v){jcMeasure=v},
get jcMeta(){return jcMeta}, set jcMeta(v){jcMeta=v},
get jcOpenEvent(){return jcOpenEvent}, set jcOpenEvent(v){jcOpenEvent=v},
get jcOriginalMeasure(){return jcOriginalMeasure},
get jcProfileDraw(){return jcProfileDraw}, set jcProfileDraw(v){jcProfileDraw=v},
get jcProfileEdit(){return jcProfileEdit}, set jcProfileEdit(v){jcProfileEdit=v},
get jcProfileOpen(){return jcProfileOpen}, set jcProfileOpen(v){jcProfileOpen=v},
get jcRank(){return jcRank}, set jcRank(v){jcRank=v},
get jcRatingBadge(){return jcRatingBadge}, set jcRatingBadge(v){jcRatingBadge=v},
get jcRefreshSummaries(){return jcRefreshSummaries}, set jcRefreshSummaries(v){jcRefreshSummaries=v},
get jcReviewControl(){return jcReviewControl}, set jcReviewControl(v){jcReviewControl=v},
get jcScore(){return jcScore}, set jcScore(v){jcScore=v},
get jcSelect(){return jcSelect}, set jcSelect(v){jcSelect=v},
get jcShowEvent(){return jcShowEvent}, set jcShowEvent(v){jcShowEvent=v},
get jcSummaryTimer(){return jcSummaryTimer}, set jcSummaryTimer(v){jcSummaryTimer=v},
get jcSyncCatalogue(){return jcSyncCatalogue}, set jcSyncCatalogue(v){jcSyncCatalogue=v},
get jl13Company(){return jl13Company}, set jl13Company(v){jl13Company=v},
get jl13Match(){return jl13Match}, set jl13Match(v){jl13Match=v},
get jl13Norm(){return jl13Norm}, set jl13Norm(v){jl13Norm=v},
get jl13OpenEvent(){return jl13OpenEvent}, set jl13OpenEvent(v){jl13OpenEvent=v},
get jl13Pool(){return jl13Pool}, set jl13Pool(v){jl13Pool=v},
get jl13RenderReport(){return jl13RenderReport}, set jl13RenderReport(v){jl13RenderReport=v},
get jl13ReportData(){return jl13ReportData}, set jl13ReportData(v){jl13ReportData=v},
get jl13ReportMatch(){return jl13ReportMatch}, set jl13ReportMatch(v){jl13ReportMatch=v},
get jl13Show(){return jl13Show}, set jl13Show(v){jl13Show=v},
get jl13Time(){return jl13Time}, set jl13Time(v){jl13Time=v},
get jl14NVBusy(){return jl14NVBusy}, set jl14NVBusy(v){jl14NVBusy=v},
get jl14NVRefresh(){return jl14NVRefresh}, set jl14NVRefresh(v){jl14NVRefresh=v},
get jl15Busy(){return jl15Busy}, set jl15Busy(v){jl15Busy=v},
get jl15Draw(){return jl15Draw}, set jl15Draw(v){jl15Draw=v},
get jl15Init(){return jl15Init}, set jl15Init(v){jl15Init=v},
get jl15Limit(){return jl15Limit}, set jl15Limit(v){jl15Limit=v},
get jl15Refresh(){return jl15Refresh}, set jl15Refresh(v){jl15Refresh=v},
get jl15Report(){return jl15Report}, set jl15Report(v){jl15Report=v},
get jl161DrawSources(){return jl161DrawSources}, set jl161DrawSources(v){jl161DrawSources=v},
get jl161Effective(){return jl161Effective}, set jl161Effective(v){jl161Effective=v},
get jl161SourceLink(){return jl161SourceLink}, set jl161SourceLink(v){jl161SourceLink=v},
get jl161Sources(){return jl161Sources},
get jl162CreateBack(){return jl162CreateBack}, set jl162CreateBack(v){jl162CreateBack=v},
get jl162CreateMissing(){return jl162CreateMissing}, set jl162CreateMissing(v){jl162CreateMissing=v},
get jl162LinkButton(){return jl162LinkButton}, set jl162LinkButton(v){jl162LinkButton=v},
get jl162LuchaLink(){return jl162LuchaLink}, set jl162LuchaLink(v){jl162LuchaLink=v},
get jl162NJPWLink(){return jl162NJPWLink}, set jl162NJPWLink(v){jl162NJPWLink=v},
get jl162OpenLink(){return jl162OpenLink}, set jl162OpenLink(v){jl162OpenLink=v},
get jl162RefreshAudit(){return jl162RefreshAudit}, set jl162RefreshAudit(v){jl162RefreshAudit=v},
get jl162Rows(){return jl162Rows}, set jl162Rows(v){jl162Rows=v},
get jl163CandidateUrl(){return jl163CandidateUrl}, set jl163CandidateUrl(v){jl163CandidateUrl=v},
get jl164Actions(){return jl164Actions}, set jl164Actions(v){jl164Actions=v},
get jl164Date(){return jl164Date}, set jl164Date(v){jl164Date=v},
get jl164Match(){return jl164Match}, set jl164Match(v){jl164Match=v},
get jl164MonitorCandidates(){return jl164MonitorCandidates}, set jl164MonitorCandidates(v){jl164MonitorCandidates=v},
get jl164ReportJob(){return jl164ReportJob}, set jl164ReportJob(v){jl164ReportJob=v},
get jl164Shared(){return jl164Shared}, set jl164Shared(v){jl164Shared=v},
get jl164Title(){return jl164Title}, set jl164Title(v){jl164Title=v},
get jl164Url(){return jl164Url}, set jl164Url(v){jl164Url=v},
get jl16Busy(){return jl16Busy}, set jl16Busy(v){jl16Busy=v},
get jl16Catalogue(){return jl16Catalogue},
get jl16DrawCoverage(){return jl16DrawCoverage}, set jl16DrawCoverage(v){jl16DrawCoverage=v},
get jl16Refresh(){return jl16Refresh}, set jl16Refresh(v){jl16Refresh=v},
get jl171CurrentSources(){return jl171CurrentSources}, set jl171CurrentSources(v){jl171CurrentSources=v},
get jl171Editing(){return jl171Editing}, set jl171Editing(v){jl171Editing=v},
get jl171Init(){return jl171Init}, set jl171Init(v){jl171Init=v},
get jl171IsScoped(){return jl171IsScoped}, set jl171IsScoped(v){jl171IsScoped=v},
get jl171Matches(){return jl171Matches}, set jl171Matches(v){jl171Matches=v},
get jl171Open(){return jl171Open}, set jl171Open(v){jl171Open=v},
get jl171RefreshEditor(){return jl171RefreshEditor}, set jl171RefreshEditor(v){jl171RefreshEditor=v},
get jl171Saving(){return jl171Saving}, set jl171Saving(v){jl171Saving=v},
get jl171Sources(){return jl171Sources}, set jl171Sources(v){jl171Sources=v},
get jl171SourceTitle(){return jl171SourceTitle}, set jl171SourceTitle(v){jl171SourceTitle=v},
get jl171Tag(){return jl171Tag}, set jl171Tag(v){jl171Tag=v},
get jl172DrawInfo(){return jl172DrawInfo}, set jl172DrawInfo(v){jl172DrawInfo=v},
get jl172SidebarKey(){return jl172SidebarKey}, set jl172SidebarKey(v){jl172SidebarKey=v},
get jl172Snapshot(){return jl172Snapshot}, set jl172Snapshot(v){jl172Snapshot=v},
get jl172Update(){return jl172Update}, set jl172Update(v){jl172Update=v},
get jl174Agenda(){return jl174Agenda}, set jl174Agenda(v){jl174Agenda=v},
get jl174CancelGeneral(){return jl174CancelGeneral}, set jl174CancelGeneral(v){jl174CancelGeneral=v},
get jl174EditGeneral(){return jl174EditGeneral}, set jl174EditGeneral(v){jl174EditGeneral=v},
get jl174EditingSource(){return jl174EditingSource}, set jl174EditingSource(v){jl174EditingSource=v},
get jl174Init(){return jl174Init}, set jl174Init(v){jl174Init=v},
get jl174LiveNav(){return jl174LiveNav}, set jl174LiveNav(v){jl174LiveNav=v},
get jl174RefreshReuse(){return jl174RefreshReuse}, set jl174RefreshReuse(v){jl174RefreshReuse=v},
get jl174RememberAgenda(){return jl174RememberAgenda}, set jl174RememberAgenda(v){jl174RememberAgenda=v},
get jl175DrawRating(){return jl175DrawRating}, set jl175DrawRating(v){jl175DrawRating=v},
get jl175Duplicate(){return jl175Duplicate}, set jl175Duplicate(v){jl175Duplicate=v},
get jl175Vote(){return jl175Vote}, set jl175Vote(v){jl175Vote=v},
get jl175VoteBusy(){return jl175VoteBusy}, set jl175VoteBusy(v){jl175VoteBusy=v},
get jl175VoteError(){return jl175VoteError}, set jl175VoteError(v){jl175VoteError=v},
get jl176FrameControls(){return jl176FrameControls}, set jl176FrameControls(v){jl176FrameControls=v},
get jl178CoverDates(){return jl178CoverDates}, set jl178CoverDates(v){jl178CoverDates=v},
get jl178CoverIdentity(){return jl178CoverIdentity}, set jl178CoverIdentity(v){jl178CoverIdentity=v},
get jl178CoverNorm(){return jl178CoverNorm}, set jl178CoverNorm(v){jl178CoverNorm=v},
get jl178CoverQuery(){return jl178CoverQuery}, set jl178CoverQuery(v){jl178CoverQuery=v},
get jl178CoverRank(){return jl178CoverRank}, set jl178CoverRank(v){jl178CoverRank=v},
get jl178Months(){return jl178Months},
get jl179AuditBusy(){return jl179AuditBusy}, set jl179AuditBusy(v){jl179AuditBusy=v},
get jl179AuditGroups(){return jl179AuditGroups}, set jl179AuditGroups(v){jl179AuditGroups=v},
get jl179AuditLimit(){return jl179AuditLimit}, set jl179AuditLimit(v){jl179AuditLimit=v},
get jl179AuditSession(){return jl179AuditSession}, set jl179AuditSession(v){jl179AuditSession=v},
get jl179CoverMetadata(){return jl179CoverMetadata}, set jl179CoverMetadata(v){jl179CoverMetadata=v},
get jl179CoverQueries(){return jl179CoverQueries}, set jl179CoverQueries(v){jl179CoverQueries=v},
get jl179CoverRank(){return jl179CoverRank}, set jl179CoverRank(v){jl179CoverRank=v},
get jl179DrawAudit(){return jl179DrawAudit}, set jl179DrawAudit(v){jl179DrawAudit=v},
get jl179Duplicates(){return jl179Duplicates}, set jl179Duplicates(v){jl179Duplicates=v},
get jl179Episode(){return jl179Episode}, set jl179Episode(v){jl179Episode=v},
get jl179EpisodePairs(){return jl179EpisodePairs}, set jl179EpisodePairs(v){jl179EpisodePairs=v},
get jl179EventIdentity(){return jl179EventIdentity}, set jl179EventIdentity(v){jl179EventIdentity=v},
get jl179GenericRank(){return jl179GenericRank}, set jl179GenericRank(v){jl179GenericRank=v},
get jl179Lucha(){return jl179Lucha}, set jl179Lucha(v){jl179Lucha=v},
get jl179ScanAudit(){return jl179ScanAudit}, set jl179ScanAudit(v){jl179ScanAudit=v},
get jl179SearchCovers(){return jl179SearchCovers}, set jl179SearchCovers(v){jl179SearchCovers=v},
get jl179SourceKeys(){return jl179SourceKeys}, set jl179SourceKeys(v){jl179SourceKeys=v},
get jl17AdminTab(){return jl17AdminTab}, set jl17AdminTab(v){jl17AdminTab=v},
get jl17AdminTabs(){return jl17AdminTabs}, set jl17AdminTabs(v){jl17AdminTabs=v},
get jl17DedupUpcoming(){return jl17DedupUpcoming}, set jl17DedupUpcoming(v){jl17DedupUpcoming=v},
get jl17DrawLog(){return jl17DrawLog}, set jl17DrawLog(v){jl17DrawLog=v},
get jl17Duration(){return jl17Duration}, set jl17Duration(v){jl17Duration=v},
get jl17LogAction(){return jl17LogAction}, set jl17LogAction(v){jl17LogAction=v},
get jl17LogoArt(){return jl17LogoArt}, set jl17LogoArt(v){jl17LogoArt=v},
get jl17Measure(){return jl17Measure}, set jl17Measure(v){jl17Measure=v},
get jl17OpenAdmin(){return jl17OpenAdmin}, set jl17OpenAdmin(v){jl17OpenAdmin=v},
get jl17Persist(){return jl17Persist}, set jl17Persist(v){jl17Persist=v},
get jl17ProfileDraw(){return jl17ProfileDraw}, set jl17ProfileDraw(v){jl17ProfileDraw=v},
get jl17ProfileTab(){return jl17ProfileTab}, set jl17ProfileTab(v){jl17ProfileTab=v},
get jl17ServerButtons(){return jl17ServerButtons}, set jl17ServerButtons(v){jl17ServerButtons=v},
get jl17SettingsDirty(){return jl17SettingsDirty}, set jl17SettingsDirty(v){jl17SettingsDirty=v},
get jl17UpcomingArt(){return jl17UpcomingArt}, set jl17UpcomingArt(v){jl17UpcomingArt=v},
get jl17WatchCache(){return jl17WatchCache}, set jl17WatchCache(v){jl17WatchCache=v},
get jl17WatchData(){return jl17WatchData}, set jl17WatchData(v){jl17WatchData=v},
get jl17WatchKey(){return jl17WatchKey}, set jl17WatchKey(v){jl17WatchKey=v},
get jl17WatchSample(){return jl17WatchSample}, set jl17WatchSample(v){jl17WatchSample=v},
get jl182AuditCatalogue(){return jl182AuditCatalogue}, set jl182AuditCatalogue(v){jl182AuditCatalogue=v},
get jl182AuditData(){return jl182AuditData}, set jl182AuditData(v){jl182AuditData=v},
get jl182AuditDecisions(){return jl182AuditDecisions}, set jl182AuditDecisions(v){jl182AuditDecisions=v},
get jl182AuditFresh(){return jl182AuditFresh}, set jl182AuditFresh(v){jl182AuditFresh=v},
get jl182AuditPrevious(){return jl182AuditPrevious}, set jl182AuditPrevious(v){jl182AuditPrevious=v},
get jl182AuditSave(){return jl182AuditSave}, set jl182AuditSave(v){jl182AuditSave=v},
get jl182AuditSig(){return jl182AuditSig}, set jl182AuditSig(v){jl182AuditSig=v},
get jl182VerifyResolved(){return jl182VerifyResolved}, set jl182VerifyResolved(v){jl182VerifyResolved=v},
get jlHasVideo(){return jlHasVideo}, set jlHasVideo(v){jlHasVideo=v},
get jlHlsLoad(){return jlHlsLoad}, set jlHlsLoad(v){jlHlsLoad=v},
get jlHlsPromise(){return jlHlsPromise}, set jlHlsPromise(v){jlHlsPromise=v},
get jlPlayerChoice(){return jlPlayerChoice}, set jlPlayerChoice(v){jlPlayerChoice=v},
get jlPlayerCurrent(){return jlPlayerCurrent}, set jlPlayerCurrent(v){jlPlayerCurrent=v},
get jlPlayerEpoch(){return jlPlayerEpoch}, set jlPlayerEpoch(v){jlPlayerEpoch=v},
get jlPlayerHls(){return jlPlayerHls}, set jlPlayerHls(v){jlPlayerHls=v},
get jlPlayerStart(){return jlPlayerStart}, set jlPlayerStart(v){jlPlayerStart=v},
get jlPlayerStop(){return jlPlayerStop}, set jlPlayerStop(v){jlPlayerStop=v},
get jlPlayerURL(){return jlPlayerURL}, set jlPlayerURL(v){jlPlayerURL=v},
get jlRollbackArt(){return jlRollbackArt}, set jlRollbackArt(v){jlRollbackArt=v},
get jlRollbackCard(){return jlRollbackCard}, set jlRollbackCard(v){jlRollbackCard=v},
get jlRollbackExtract(){return jlRollbackExtract}, set jlRollbackExtract(v){jlRollbackExtract=v},
get jlRollbackFicha(){return jlRollbackFicha}, set jlRollbackFicha(v){jlRollbackFicha=v},
get jlRollbackHeader(){return jlRollbackHeader}, set jlRollbackHeader(v){jlRollbackHeader=v},
get jlRollbackHome(){return jlRollbackHome}, set jlRollbackHome(v){jlRollbackHome=v},
get jlRollbackHomeBusy(){return jlRollbackHomeBusy}, set jlRollbackHomeBusy(v){jlRollbackHomeBusy=v},
get jlRollbackHomePoll(){return jlRollbackHomePoll}, set jlRollbackHomePoll(v){jlRollbackHomePoll=v},
get jlRollbackHomeStamp(){return jlRollbackHomeStamp}, set jlRollbackHomeStamp(v){jlRollbackHomeStamp=v},
get jlRollbackHomeToken(){return jlRollbackHomeToken}, set jlRollbackHomeToken(v){jlRollbackHomeToken=v},
get jlRollbackKnown(){return jlRollbackKnown},
get jlRollbackKnownEvent(){return jlRollbackKnownEvent}, set jlRollbackKnownEvent(v){jlRollbackKnownEvent=v},
get jlRollbackManual(){return jlRollbackManual}, set jlRollbackManual(v){jlRollbackManual=v},
get jlRollbackMatchRows(){return jlRollbackMatchRows}, set jlRollbackMatchRows(v){jlRollbackMatchRows=v},
get jlRollbackRead(){return jlRollbackRead}, set jlRollbackRead(v){jlRollbackRead=v},
get jlRollbackSelect(){return jlRollbackSelect}, set jlRollbackSelect(v){jlRollbackSelect=v},
get jlSmartBind(){return jlSmartBind}, set jlSmartBind(v){jlSmartBind=v},
get jlSmartResolve(){return jlSmartResolve}, set jlSmartResolve(v){jlSmartResolve=v},
get jlSyncVideoOnly(){return jlSyncVideoOnly}, set jlSyncVideoOnly(v){jlSyncVideoOnly=v},
get jlV5Attempt(){return jlV5Attempt}, set jlV5Attempt(v){jlV5Attempt=v},
get jlV5Auto(){return jlV5Auto}, set jlV5Auto(v){jlV5Auto=v},
get jlV5AutoNext(){return jlV5AutoNext}, set jlV5AutoNext(v){jlV5AutoNext=v},
get jlV5AutoPlay(){return jlV5AutoPlay}, set jlV5AutoPlay(v){jlV5AutoPlay=v},
get jlV5Available(){return jlV5Available}, set jlV5Available(v){jlV5Available=v},
get jlV5Candidates(){return jlV5Candidates}, set jlV5Candidates(v){jlV5Candidates=v},
get jlV5Choose(){return jlV5Choose}, set jlV5Choose(v){jlV5Choose=v},
get jlV5Current(){return jlV5Current}, set jlV5Current(v){jlV5Current=v},
get jlV5Failure(){return jlV5Failure}, set jlV5Failure(v){jlV5Failure=v},
get jlV5Failures(){return jlV5Failures}, set jlV5Failures(v){jlV5Failures=v},
get jlV5LoadTimer(){return jlV5LoadTimer}, set jlV5LoadTimer(v){jlV5LoadTimer=v},
get jlV5Logo(){return jlV5Logo}, set jlV5Logo(v){jlV5Logo=v},
get jlV5LogoCache(){return jlV5LogoCache}, set jlV5LogoCache(v){jlV5LogoCache=v},
get jlV5LogoPages(){return jlV5LogoPages}, set jlV5LogoPages(v){jlV5LogoPages=v},
get jlV5ManualEvent(){return jlV5ManualEvent}, set jlV5ManualEvent(v){jlV5ManualEvent=v},
get jlV5Matching(){return jlV5Matching}, set jlV5Matching(v){jlV5Matching=v},
get jlV5ModalToken(){return jlV5ModalToken}, set jlV5ModalToken(v){jlV5ModalToken=v},
get jlV5Norm(){return jlV5Norm}, set jlV5Norm(v){jlV5Norm=v},
get jlV5Reset(){return jlV5Reset}, set jlV5Reset(v){jlV5Reset=v},
get jlV5Retry(){return jlV5Retry}, set jlV5Retry(v){jlV5Retry=v},
get jlV5Selected(){return jlV5Selected}, set jlV5Selected(v){jlV5Selected=v},
get jlV5SelectedKey(){return jlV5SelectedKey}, set jlV5SelectedKey(v){jlV5SelectedKey=v},
get jlV5Show(){return jlV5Show}, set jlV5Show(v){jlV5Show=v},
get jlV5Watch(){return jlV5Watch}, set jlV5Watch(v){jlV5Watch=v},
get jlV5WatchVideo(){return jlV5WatchVideo}, set jlV5WatchVideo(v){jlV5WatchVideo=v},
get jlV5Wiki(){return jlV5Wiki}, set jlV5Wiki(v){jlV5Wiki=v},
get jlV5WikiCache(){return jlV5WikiCache}, set jlV5WikiCache(v){jlV5WikiCache=v},
get jlV5WikiEvent(){return jlV5WikiEvent}, set jlV5WikiEvent(v){jlV5WikiEvent=v},
get jlVideoHidden(){return jlVideoHidden}, set jlVideoHidden(v){jlVideoHidden=v},
get jlVideoKey(){return jlVideoKey}, set jlVideoKey(v){jlVideoKey=v},
get jlVideoOnly(){return jlVideoOnly}, set jlVideoOnly(v){jlVideoOnly=v},
get jlVideoPrefs(){return jlVideoPrefs}, set jlVideoPrefs(v){jlVideoPrefs=v},
get JOJO_ADMIN_SESSION_KEY(){return JOJO_ADMIN_SESSION_KEY}, set JOJO_ADMIN_SESSION_KEY(v){JOJO_ADMIN_SESSION_KEY=v},
get jojo12ConfirmNxt(){return jojo12ConfirmNxt}, set jojo12ConfirmNxt(v){jojo12ConfirmNxt=v},
get jojo12PendingRows(){return jojo12PendingRows}, set jojo12PendingRows(v){jojo12PendingRows=v},
get jojoAccount(){return jojoAccount}, set jojoAccount(v){jojoAccount=v},
get jojoAccountBase(){return jojoAccountBase}, set jojoAccountBase(v){jojoAccountBase=v},
get jojoAccountTimer(){return jojoAccountTimer}, set jojoAccountTimer(v){jojoAccountTimer=v},
get jojoAgendaTimer(){return jojoAgendaTimer}, set jojoAgendaTimer(v){jojoAgendaTimer=v},
get jojoAvatarDraft(){return jojoAvatarDraft}, set jojoAvatarDraft(v){jojoAvatarDraft=v},
get jojoAvatarGeneration(){return jojoAvatarGeneration}, set jojoAvatarGeneration(v){jojoAvatarGeneration=v},
get jojoAvatarImage(){return jojoAvatarImage}, set jojoAvatarImage(v){jojoAvatarImage=v},
get jojoChatApi(){return jojoChatApi}, set jojoChatApi(v){jojoChatApi=v},
get jojoChatDraw(){return jojoChatDraw}, set jojoChatDraw(v){jojoChatDraw=v},
get jojoChatEpoch(){return jojoChatEpoch}, set jojoChatEpoch(v){jojoChatEpoch=v},
get jojoChatPending(){return jojoChatPending}, set jojoChatPending(v){jojoChatPending=v},
get jojoChatRequest(){return jojoChatRequest}, set jojoChatRequest(v){jojoChatRequest=v},
get jojoChatText(){return jojoChatText}, set jojoChatText(v){jojoChatText=v},
get jojoChatTimer(){return jojoChatTimer}, set jojoChatTimer(v){jojoChatTimer=v},
get jojoChatToken(){return jojoChatToken}, set jojoChatToken(v){jojoChatToken=v},
get jojoCheckMember(){return jojoCheckMember}, set jojoCheckMember(v){jojoCheckMember=v},
get jojoClearLive(){return jojoClearLive}, set jojoClearLive(v){jojoClearLive=v},
get jojoCoverChoices(){return jojoCoverChoices}, set jojoCoverChoices(v){jojoCoverChoices=v},
get jojoDrawLive(){return jojoDrawLive}, set jojoDrawLive(v){jojoDrawLive=v},
get jojoEventMatch(){return jojoEventMatch}, set jojoEventMatch(v){jojoEventMatch=v},
get jojoFallbackPoster(){return jojoFallbackPoster}, set jojoFallbackPoster(v){jojoFallbackPoster=v},
get jojoFavoriteRank(){return jojoFavoriteRank}, set jojoFavoriteRank(v){jojoFavoriteRank=v},
get jojoFetchSchedule(){return jojoFetchSchedule}, set jojoFetchSchedule(v){jojoFetchSchedule=v},
get jojoFindCoverCandidates(){return jojoFindCoverCandidates}, set jojoFindCoverCandidates(v){jojoFindCoverCandidates=v},
get jojoGetChatApi(){return jojoGetChatApi}, set jojoGetChatApi(v){jojoGetChatApi=v},
get jojoIsAdmin(){return jojoIsAdmin}, set jojoIsAdmin(v){jojoIsAdmin=v},
get jojoLiveAct(){return jojoLiveAct}, set jojoLiveAct(v){jojoLiveAct=v},
get jojoLiveAgenda(){return jojoLiveAgenda}, set jojoLiveAgenda(v){jojoLiveAgenda=v},
get jojoLiveCatalog(){return jojoLiveCatalog}, set jojoLiveCatalog(v){jojoLiveCatalog=v},
get jojoLiveCategory(){return jojoLiveCategory}, set jojoLiveCategory(v){jojoLiveCategory=v},
get jojoLiveConfig(){return jojoLiveConfig}, set jojoLiveConfig(v){jojoLiveConfig=v},
get jojoLiveDate(){return jojoLiveDate}, set jojoLiveDate(v){jojoLiveDate=v},
get jojoLiveDateTime(){return jojoLiveDateTime}, set jojoLiveDateTime(v){jojoLiveDateTime=v},
get jojoLiveEpoch(){return jojoLiveEpoch}, set jojoLiveEpoch(v){jojoLiveEpoch=v},
get jojoLiveFetch(){return jojoLiveFetch}, set jojoLiveFetch(v){jojoLiveFetch=v},
get jojoLiveRemote(){return jojoLiveRemote}, set jojoLiveRemote(v){jojoLiveRemote=v},
get jojoLiveReq(){return jojoLiveReq}, set jojoLiveReq(v){jojoLiveReq=v},
get jojoLiveSelected(){return jojoLiveSelected}, set jojoLiveSelected(v){jojoLiveSelected=v},
get jojoLiveSwitch(){return jojoLiveSwitch}, set jojoLiveSwitch(v){jojoLiveSwitch=v},
get jojoLoadMemberPrefs(){return jojoLoadMemberPrefs}, set jojoLoadMemberPrefs(v){jojoLoadMemberPrefs=v},
get jojoLocalLogout(){return jojoLocalLogout}, set jojoLocalLogout(v){jojoLocalLogout=v},
get jojoMagicCover(){return jojoMagicCover}, set jojoMagicCover(v){jojoMagicCover=v},
get jojoManage(){return jojoManage}, set jojoManage(v){jojoManage=v},
get jojoMember(){return jojoMember}, set jojoMember(v){jojoMember=v},
get jojoMemberLine(){return jojoMemberLine}, set jojoMemberLine(v){jojoMemberLine=v},
get jojoMemberSession(){return jojoMemberSession}, set jojoMemberSession(v){jojoMemberSession=v},
get jojoNativeFetch(){return jojoNativeFetch}, set jojoNativeFetch(v){jojoNativeFetch=v},
get jojoPrefs(){return jojoPrefs}, set jojoPrefs(v){jojoPrefs=v},
get jojoPreviewAvatar(){return jojoPreviewAvatar}, set jojoPreviewAvatar(v){jojoPreviewAvatar=v},
get jojoPrivateKey(){return jojoPrivateKey}, set jojoPrivateKey(v){jojoPrivateKey=v},
get jojoPromptMaster(){return jojoPromptMaster}, set jojoPromptMaster(v){jojoPromptMaster=v},
get jojoReconcileSchedule(){return jojoReconcileSchedule}, set jojoReconcileSchedule(v){jojoReconcileSchedule=v},
get jojoRefreshAgenda(){return jojoRefreshAgenda}, set jojoRefreshAgenda(v){jojoRefreshAgenda=v},
get jojoRefreshMasterSessionUI(){return jojoRefreshMasterSessionUI}, set jojoRefreshMasterSessionUI(v){jojoRefreshMasterSessionUI=v},
get jojoRefreshMembers(){return jojoRefreshMembers}, set jojoRefreshMembers(v){jojoRefreshMembers=v},
get jojoRenderChannel(){return jojoRenderChannel}, set jojoRenderChannel(v){jojoRenderChannel=v},
get jojoRenderEventCandidates(){return jojoRenderEventCandidates}, set jojoRenderEventCandidates(v){jojoRenderEventCandidates=v},
get jojoRenderNV(){return jojoRenderNV}, set jojoRenderNV(v){jojoRenderNV=v},
get jojoResizeAvatar(){return jojoResizeAvatar}, set jojoResizeAvatar(v){jojoResizeAvatar=v},
get jojoScheduleFix(){return jojoScheduleFix}, set jojoScheduleFix(v){jojoScheduleFix=v},
get jojoScheduleSuppressed(){return jojoScheduleSuppressed}, set jojoScheduleSuppressed(v){jojoScheduleSuppressed=v},
get jojoSeedAgenda(){return jojoSeedAgenda}, set jojoSeedAgenda(v){jojoSeedAgenda=v},
get jojoSessionKey(){return jojoSessionKey}, set jojoSessionKey(v){jojoSessionKey=v},
get jojoSetMember(){return jojoSetMember}, set jojoSetMember(v){jojoSetMember=v},
get jojoSetPoster(){return jojoSetPoster}, set jojoSetPoster(v){jojoSetPoster=v},
get jojoShowProfile(){return jojoShowProfile}, set jojoShowProfile(v){jojoShowProfile=v},
get jojoLoadReferralInfo(){return jojoLoadReferralInfo}, set jojoLoadReferralInfo(v){jojoLoadReferralInfo=v},
get jojoLoadMyRequests(){return jojoLoadMyRequests}, set jojoLoadMyRequests(v){jojoLoadMyRequests=v},
get jojoOpenRequests(){return jojoOpenRequests}, set jojoOpenRequests(v){jojoOpenRequests=v},
get jojoShows(){return jojoShows}, set jojoShows(v){jojoShows=v},
get loadEventEdits(){return loadEventEdits}, set loadEventEdits(v){loadEventEdits=v},
get loadMonitorStatus(){return loadMonitorStatus}, set loadMonitorStatus(v){loadMonitorStatus=v},
get loadWatch(){return loadWatch}, set loadWatch(v){loadWatch=v},
get localISODate(){return localISODate}, set localISODate(v){localISODate=v},
get mergeManualPpvs(){return mergeManualPpvs}, set mergeManualPpvs(v){mergeManualPpvs=v},
get mergeUpdates(){return mergeUpdates}, set mergeUpdates(v){mergeUpdates=v},
get names(){return names}, set names(v){names=v},
get nextWeeklyByShow(){return nextWeeklyByShow}, set nextWeeklyByShow(v){nextWeeklyByShow=v},
get okruVideoId(){return okruVideoId}, set okruVideoId(v){okruVideoId=v},
get open(){return open}, set open(v){open=v},
get openEventEditor(){return openEventEditor}, set openEventEditor(v){openEventEditor=v},
get pfAdminEnter(){return pfAdminEnter}, set pfAdminEnter(v){pfAdminEnter=v},
get pfAdminInit(){return pfAdminInit}, set pfAdminInit(v){pfAdminInit=v},
get pfAdminRefresh(){return pfAdminRefresh}, set pfAdminRefresh(v){pfAdminRefresh=v},
get pfAdminVisible(){return pfAdminVisible}, set pfAdminVisible(v){pfAdminVisible=v},
get pfBootReady(){return pfBootReady}, set pfBootReady(v){pfBootReady=v},
get pfBRDate(){return pfBRDate},
get pfBRDateTime(){return pfBRDateTime},
get pfCatalogueJobs(){return pfCatalogueJobs}, set pfCatalogueJobs(v){pfCatalogueJobs=v},
get pfFullCatalogues(){return pfFullCatalogues}, set pfFullCatalogues(v){pfFullCatalogues=v},
get pfFullHome(){return pfFullHome}, set pfFullHome(v){pfFullHome=v},
get pfHome(){return pfHome}, set pfHome(v){pfHome=v},
get pfLibraryChoice(){return pfLibraryChoice}, set pfLibraryChoice(v){pfLibraryChoice=v},
get pfLimited(){return pfLimited}, set pfLimited(v){pfLimited=v},
get pfListCache(){return pfListCache}, set pfListCache(v){pfListCache=v},
get pfLoadHomeIndex(){return pfLoadHomeIndex}, set pfLoadHomeIndex(v){pfLoadHomeIndex=v},
get pfLocalDates(){return pfLocalDates}, set pfLocalDates(v){pfLocalDates=v},
get pfLocalDay(){return pfLocalDay}, set pfLocalDay(v){pfLocalDay=v},
get pfMonitorConfig(){return pfMonitorConfig}, set pfMonitorConfig(v){pfMonitorConfig=v},
get pfNJPWRows(){return pfNJPWRows}, set pfNJPWRows(v){pfNJPWRows=v},
get pfPickGeneration(){return pfPickGeneration}, set pfPickGeneration(v){pfPickGeneration=v},
get pfPreview(){return pfPreview}, set pfPreview(v){pfPreview=v},
get pfReadJson(){return pfReadJson}, set pfReadJson(v){pfReadJson=v},
get pfShowBucketRaw(){return pfShowBucketRaw}, set pfShowBucketRaw(v){pfShowBucketRaw=v},
get pfShowCache(){return pfShowCache}, set pfShowCache(v){pfShowCache=v},
get pick(){return pick}, set pick(v){pick=v},
get playDirect(){return playDirect}, set playDirect(v){playDirect=v},
get playEmbed(){return playEmbed}, set playEmbed(v){playEmbed=v},
get queueIndex(){return queueIndex}, set queueIndex(v){queueIndex=v},
get remember(){return remember}, set remember(v){remember=v},
get removeWatch(){return removeWatch}, set removeWatch(v){removeWatch=v},
get render(){return render}, set render(v){render=v},
get renderContinue(){return renderContinue}, set renderContinue(v){renderContinue=v},
get renderUpcoming(){return renderUpcoming}, set renderUpcoming(v){renderUpcoming=v},
get reportedBroken(){return reportedBroken}, set reportedBroken(v){reportedBroken=v},
get saveCompany(){return saveCompany}, set saveCompany(v){saveCompany=v},
get saveWatch(){return saveWatch}, set saveWatch(v){saveWatch=v},
get scheduledVisible(){return scheduledVisible}, set scheduledVisible(v){scheduledVisible=v},
get selectYear(){return selectYear}, set selectYear(v){selectYear=v},
get setYearOptions(){return setYearOptions}, set setYearOptions(v){setYearOptions=v},
get showBucket(){return showBucket}, set showBucket(v){showBucket=v},
get sourceName(){return sourceName}, set sourceName(v){sourceName=v},
get sourceUrl(){return sourceUrl}, set sourceUrl(v){sourceUrl=v},
get st11AgendaRows(){return st11AgendaRows}, set st11AgendaRows(v){st11AgendaRows=v},
get st11Countdown(){return st11Countdown}, set st11Countdown(v){st11Countdown=v},
get st11DrawAgenda(){return st11DrawAgenda}, set st11DrawAgenda(v){st11DrawAgenda=v},
get st11Fmt(){return st11Fmt}, set st11Fmt(v){st11Fmt=v},
get st11PlayerChips(){return st11PlayerChips}, set st11PlayerChips(v){st11PlayerChips=v},
get st11Poster(){return st11Poster}, set st11Poster(v){st11Poster=v},
get st11SyncControls(){return st11SyncControls}, set st11SyncControls(v){st11SyncControls=v},
get stAdminStats(){return stAdminStats}, set stAdminStats(v){stAdminStats=v},
get stAllRows(){return stAllRows}, set stAllRows(v){stAllRows=v},
get start(){return start}, set start(v){start=v},
get state(){return state}, set state(v){state=v},
get status(){return status}, set status(v){status=v},
get stCoverQuery(){return stCoverQuery}, set stCoverQuery(v){stCoverQuery=v},
get stHero(){return stHero}, set stHero(v){stHero=v},
get stNavigate(){return stNavigate}, set stNavigate(v){stNavigate=v},
get stOpenRow(){return stOpenRow}, set stOpenRow(v){stOpenRow=v},
get storeWatch(){return storeWatch}, set storeWatch(v){storeWatch=v},
get stPage(){return stPage}, set stPage(v){stPage=v},
get stPlayerTrusted(){return stPlayerTrusted}, set stPlayerTrusted(v){stPlayerTrusted=v},
get stPlayerUpdate(){return stPlayerUpdate}, set stPlayerUpdate(v){stPlayerUpdate=v},
get stRail(){return stRail}, set stRail(v){stRail=v},
get stRailPages(){return stRailPages}, set stRailPages(v){stRailPages=v},
get stRefreshViews(){return stRefreshViews}, set stRefreshViews(v){stRefreshViews=v},
get stRenderHome(){return stRenderHome}, set stRenderHome(v){stRenderHome=v},
get stRenderList(){return stRenderList}, set stRenderList(v){stRenderList=v},
get stRenderPager(){return stRenderPager}, set stRenderPager(v){stRenderPager=v},
get stRenderTrusted(){return stRenderTrusted}, set stRenderTrusted(v){stRenderTrusted=v},
get stSaved(){return stSaved}, set stSaved(v){stSaved=v},
get stSaveLabels(){return stSaveLabels}, set stSaveLabels(v){stSaveLabels=v},
get stSearchImages(){return stSearchImages},
get stSearchCommons(){return stSearchCommons}, set stSearchCommons(v){stSearchCommons=v},
get stSearchOpenverse(){return stSearchOpenverse}, set stSearchOpenverse(v){stSearchOpenverse=v},
get stSetNav(){return stSetNav}, set stSetNav(v){stSetNav=v},
get stTile(){return stTile}, set stTile(v){stTile=v},
get stToggleSave(){return stToggleSave}, set stToggleSave(v){stToggleSave=v},
get stTrustedItems(){return stTrustedItems}, set stTrustedItems(v){stTrustedItems=v},
get stView(){return stView}, set stView(v){stView=v},
get stWatchList(){return stWatchList}, set stWatchList(v){stWatchList=v},
get switchEvent(){return switchEvent}, set switchEvent(v){switchEvent=v},
get txt(){return txt}, set txt(v){txt=v},
get updateEpisodeNav(){return updateEpisodeNav}, set updateEpisodeNav(v){updateEpisodeNav=v},
get updateShowFilter(){return updateShowFilter}, set updateShowFilter(v){updateShowFilter=v},
get updateSourceDebug(){return updateSourceDebug}, set updateSourceDebug(v){updateSourceDebug=v},
get updateYearRail(){return updateYearRail}, set updateYearRail(v){updateYearRail=v},
get watchId(){return watchId}, set watchId(v){watchId=v},
get weeklyBucket(){return weeklyBucket}, set weeklyBucket(v){weeklyBucket=v}
};
const __jojo_home=create_home(__jojoRuntime);
var jojoFallbackPoster=__jojo_home.jojoFallbackPoster,
jojoSetPoster=__jojo_home.jojoSetPoster,
loadTrustedSites=__jojo_home.loadTrustedSites,
stSetNav=__jojo_home.stSetNav,
stNavigate=__jojo_home.stNavigate,
stRenderPager=__jojo_home.stRenderPager,
stWatchList=__jojo_home.stWatchList,
stSaved=__jojo_home.stSaved,
stToggleSave=__jojo_home.stToggleSave,
stSaveLabels=__jojo_home.stSaveLabels,
stOpenRow=__jojo_home.stOpenRow,
stTile=__jojo_home.stTile,
stRenderList=__jojo_home.stRenderList,
stRail=__jojo_home.stRail,
jojo12PendingRows=__jojo_home.jojo12PendingRows,
stRenderHome=__jojo_home.stRenderHome,
stRenderTrusted=__jojo_home.stRenderTrusted,
stPlayerTrusted=__jojo_home.stPlayerTrusted,
stAdminStats=__jojo_home.stAdminStats,
stRefreshViews=__jojo_home.stRefreshViews;
const __jojo_player=create_player(__jojoRuntime);
var formatSeconds=__jojo_player.formatSeconds,
saveWatch=__jojo_player.saveWatch,
renderContinue=__jojo_player.renderContinue,
reportedBroken=__jojo_player.reportedBroken,
updateSourceDebug=__jojo_player.updateSourceDebug,
loadBrokenSources=__jojo_player.loadBrokenSources,
okruVideoId=__jojo_player.okruVideoId,
sourceUrl=__jojo_player.sourceUrl,
bilibiliEmbedUrl=__jojo_player.bilibiliEmbedUrl,
bilibiliNotice=__jojo_player.bilibiliNotice,
archiveId=__jojo_player.archiveId,
archivedetail=__jojo_player.archivedetail,
playDirect=__jojo_player.playDirect,
playEmbed=__jojo_player.playEmbed,
changeSource=__jojo_player.changeSource,
queueIndex=__jojo_player.queueIndex,
updateEpisodeNav=__jojo_player.updateEpisodeNav,
switchEvent=__jojo_player.switchEvent,
onVideoEnded=__jojo_player.onVideoEnded,
open=__jojo_player.open,
close=__jojo_player.close,
vlc=__jojo_player.vlc,
isTyping=__jojo_player.isTyping,
spatial=__jojo_player.spatial,
stPlayerUpdate=__jojo_player.stPlayerUpdate,
st11Fmt=__jojo_player.st11Fmt,
st11SyncControls=__jojo_player.st11SyncControls,
st11PlayerChips=__jojo_player.st11PlayerChips,
st11Init=__jojo_player.st11Init;
const __jojo_catalogue=create_catalogue(__jojoRuntime);
var setYearOptions=__jojo_catalogue.setYearOptions,
updateYearRail=__jojo_catalogue.updateYearRail,
selectYear=__jojo_catalogue.selectYear,
jojoScheduleSuppressed=__jojo_catalogue.jojoScheduleSuppressed,
jojoReconcileSchedule=__jojo_catalogue.jojoReconcileSchedule,
jojoFetchSchedule=__jojo_catalogue.jojoFetchSchedule,
fetchUpdates=__jojo_catalogue.fetchUpdates,
jojo12ConfirmNxt=__jojo_catalogue.jojo12ConfirmNxt,
isPpv=__jojo_catalogue.isPpv,
mergeUpdates=__jojo_catalogue.mergeUpdates,
mergeManualPpvs=__jojo_catalogue.mergeManualPpvs,
localISODate=__jojo_catalogue.localISODate,
weeklyBucket=__jojo_catalogue.weeklyBucket,
nextWeeklyByShow=__jojo_catalogue.nextWeeklyByShow,
scheduledVisible=__jojo_catalogue.scheduledVisible,
renderUpcoming=__jojo_catalogue.renderUpcoming,
fetchCompany=__jojo_catalogue.fetchCompany,
showBucket=__jojo_catalogue.showBucket,
pfShowBucketRaw=__jojo_catalogue.pfShowBucketRaw,
updateShowFilter=__jojo_catalogue.updateShowFilter,
jlVideoKey=__jojo_catalogue.jlVideoKey,
jlVideoOnly=__jojo_catalogue.jlVideoOnly,
jlHasVideo=__jojo_catalogue.jlHasVideo,
jlSyncVideoOnly=__jojo_catalogue.jlSyncVideoOnly,
jlToggleVideoOnly=__jojo_catalogue.jlToggleVideoOnly,
pick=__jojo_catalogue.pick,
chronology=__jojo_catalogue.chronology,
apply=__jojo_catalogue.apply,
sourceName=__jojo_catalogue.sourceName,
eventImage=__jojo_catalogue.eventImage,
cardDateBR=__jojo_catalogue.cardDateBR,
render=__jojo_catalogue.render,
jojoSeedAgenda=__jojo_catalogue.jojoSeedAgenda,
jojoLoadMirrors=__jojo_catalogue.jojoLoadMirrors,
jl162Rows=__jojo_catalogue.jl162Rows;
var initMonitorManual,initFillPhotos,initAutoMatchSync,initLinkHealth,initReviewPanel,loadMonitorStatus,initPpvAudit,initRecentLinksAudit;
const __jojo_editor_audit=create_editor_audit(__jojoRuntime);
var jojoCoverChoices=__jojo_editor_audit.jojoCoverChoices,
jl178CoverNorm=__jojo_editor_audit.jl178CoverNorm,
jl178CoverDates=__jojo_editor_audit.jl178CoverDates,
jl178CoverIdentity=__jojo_editor_audit.jl178CoverIdentity,
jl178CoverQuery=__jojo_editor_audit.jl178CoverQuery,
jl178CoverRank=__jojo_editor_audit.jl178CoverRank,
jl179Lucha=__jojo_editor_audit.jl179Lucha,
jl179Episode=__jojo_editor_audit.jl179Episode,
jl179CoverQueries=__jojo_editor_audit.jl179CoverQueries,
jl179EpisodePairs=__jojo_editor_audit.jl179EpisodePairs,
jl179CoverMetadata=__jojo_editor_audit.jl179CoverMetadata,
jl179CoverRank=__jojo_editor_audit.jl179CoverRank,
jl179GenericRank=__jojo_editor_audit.jl179GenericRank,
jl179SearchCovers=__jojo_editor_audit.jl179SearchCovers,
jojoMagicCover=__jojo_editor_audit.jojoMagicCover,
jojoEventMatch=__jojo_editor_audit.jojoEventMatch,
approvedSourcesByEvent=__jojo_editor_audit.approvedSourcesByEvent,
editorBaseForEvent=__jojo_editor_audit.editorBaseForEvent,
editSourceKey=__jojo_editor_audit.editSourceKey,
editSourceUrl=__jojo_editor_audit.editSourceUrl,
editKeyForUrl=__jojo_editor_audit.editKeyForUrl,
applyEventEditRow=__jojo_editor_audit.applyEventEditRow,
loadEventEdits=__jojo_editor_audit.loadEventEdits,
archiveDownloadFromDetails=__jojo_editor_audit.archiveDownloadFromDetails,
archiveQueryApi=__jojo_editor_audit.archiveQueryApi,
editArchivePicker=__jojo_editor_audit.editArchivePicker,
editShowSourceRow=__jojo_editor_audit.editShowSourceRow,
editRefreshPreview=__jojo_editor_audit.editRefreshPreview,
openEventEditor=__jojo_editor_audit.openEventEditor,
initEventEditor=__jojo_editor_audit.initEventEditor,
jl179SourceKeys=__jojo_editor_audit.jl179SourceKeys,
jl179EventIdentity=__jojo_editor_audit.jl179EventIdentity,
jl179Duplicates=__jojo_editor_audit.jl179Duplicates,
jl182AuditData=__jojo_editor_audit.jl182AuditData,
jl182AuditSig=__jojo_editor_audit.jl182AuditSig,
jl182AuditSave=__jojo_editor_audit.jl182AuditSave,
jl182VerifyResolved=__jojo_editor_audit.jl182VerifyResolved,
jl179DrawAudit=__jojo_editor_audit.jl179DrawAudit,
jl182AuditCatalogue=__jojo_editor_audit.jl182AuditCatalogue,
jl179ScanAudit=__jojo_editor_audit.jl179ScanAudit,
jl179Init=__jojo_editor_audit.jl179Init,
stCoverQuery=__jojo_editor_audit.stCoverQuery,
stCoverLinks=__jojo_editor_audit.stCoverLinks,
stSearchCommons=__jojo_editor_audit.stSearchCommons,
stSearchOpenverse=__jojo_editor_audit.stSearchOpenverse,
stSearchImages=__jojo_editor_audit.stSearchImages,
jl13ReportData=__jojo_editor_audit.jl13ReportData,
jl13ReportMatch=__jojo_editor_audit.jl13ReportMatch,
jl164Url=__jojo_editor_audit.jl164Url,
jl164Date=__jojo_editor_audit.jl164Date,
jl164Title=__jojo_editor_audit.jl164Title,
jl164Match=__jojo_editor_audit.jl164Match,
jl164Shared=__jojo_editor_audit.jl164Shared,
jl164Actions=__jojo_editor_audit.jl164Actions,
jl13RenderReport=__jojo_editor_audit.jl13RenderReport,
jl14NVRefresh=__jojo_editor_audit.jl14NVRefresh,
jl15Draw=__jojo_editor_audit.jl15Draw,
jl15Refresh=__jojo_editor_audit.jl15Refresh,
jl15Init=__jojo_editor_audit.jl15Init,
jl13Init=__jojo_editor_audit.jl13Init,
jl16DrawCoverage=__jojo_editor_audit.jl16DrawCoverage,
jl162LinkButton=__jojo_editor_audit.jl162LinkButton,
jl162RefreshAudit=__jojo_editor_audit.jl162RefreshAudit,
jl162OpenLink=__jojo_editor_audit.jl162OpenLink,
jl162LuchaLink=__jojo_editor_audit.jl162LuchaLink,
jl162NJPWLink=__jojo_editor_audit.jl162NJPWLink,
jl161Effective=__jojo_editor_audit.jl161Effective,
jl163CandidateUrl=__jojo_editor_audit.jl163CandidateUrl,
jl161SourceLink=__jojo_editor_audit.jl161SourceLink,
jl161DrawSources=__jojo_editor_audit.jl161DrawSources,
jl16Refresh=__jojo_editor_audit.jl16Refresh,
jl16Init=__jojo_editor_audit.jl16Init;
const __jojo_live=create_live(__jojoRuntime);
var jojoLiveDateTime=__jojo_live.jojoLiveDateTime,
jojoLiveFetch=__jojo_live.jojoLiveFetch,
jojoLiveCatalog=__jojo_live.jojoLiveCatalog,
jojoRenderNV=__jojo_live.jojoRenderNV,
jojoLiveAct=__jojo_live.jojoLiveAct,
jojoLiveInit=__jojo_live.jojoLiveInit,
jojoLiveDate=__jojo_live.jojoLiveDate,
jojoLiveAgenda=__jojo_live.jojoLiveAgenda,
jojoClearLive=__jojo_live.jojoClearLive,
jojoLiveSwitch=__jojo_live.jojoLiveSwitch,
jojoRefreshAgenda=__jojo_live.jojoRefreshAgenda,
jojoDrawLive=__jojo_live.jojoDrawLive,
jlV5Selected=__jojo_live.jlV5Selected,
jlV5Norm=__jojo_live.jlV5Norm,
jlV5Show=__jojo_live.jlV5Show,
jlV5Matching=__jojo_live.jlV5Matching,
jlV5Available=__jojo_live.jlV5Available,
jlV5Current=__jojo_live.jlV5Current,
jlV5Candidates=__jojo_live.jlV5Candidates,
jlV5Reset=__jojo_live.jlV5Reset,
jlV5Choose=__jojo_live.jlV5Choose,
jlV5AutoNext=__jojo_live.jlV5AutoNext,
jlV5Failure=__jojo_live.jlV5Failure,
jlV5AutoPlay=__jojo_live.jlV5AutoPlay,
jlV5WatchVideo=__jojo_live.jlV5WatchVideo,
jlV5Wiki=__jojo_live.jlV5Wiki,
jlV5Logo=__jojo_live.jlV5Logo,
jlV5WikiEvent=__jojo_live.jlV5WikiEvent,
jlRollbackManual=__jojo_live.jlRollbackManual,
jlRollbackSelect=__jojo_live.jlRollbackSelect,
jlPlayerStop=__jojo_live.jlPlayerStop,
jlSmartResolve=__jojo_live.jlSmartResolve,
jlSmartBind=__jojo_live.jlSmartBind,
jlPlayerURL=__jojo_live.jlPlayerURL,
jlHlsLoad=__jojo_live.jlHlsLoad,
jlPlayerStart=__jojo_live.jlPlayerStart,
jojoRenderChannel=__jojo_live.jojoRenderChannel,
jojoChatDraw=__jojo_live.jojoChatDraw,
jojoChatRequest=__jojo_live.jojoChatRequest,
jl13Company=__jojo_live.jl13Company,
jl13Show=__jojo_live.jl13Show,
jl13Norm=__jojo_live.jl13Norm,
jl13Pool=__jojo_live.jl13Pool,
jl13Match=__jojo_live.jl13Match,
st11AgendaRows=__jojo_live.st11AgendaRows,
st11Poster=__jojo_live.st11Poster,
st11Countdown=__jojo_live.st11Countdown,
jl13Time=__jojo_live.jl13Time,
jl13OpenEvent=__jojo_live.jl13OpenEvent,
st11DrawAgenda=__jojo_live.st11DrawAgenda,
jlRollbackCard=__jojo_live.jlRollbackCard,
jlRollbackArt=__jojo_live.jlRollbackArt,
jlRollbackRead=__jojo_live.jlRollbackRead,
jlRollbackHeader=__jojo_live.jlRollbackHeader,
jlRollbackExtract=__jojo_live.jlRollbackExtract,
jlRollbackKnownEvent=__jojo_live.jlRollbackKnownEvent,
jlRollbackMatchRows=__jojo_live.jlRollbackMatchRows,
jlRollbackFicha=__jojo_live.jlRollbackFicha,
jlRollbackHome=__jojo_live.jlRollbackHome,
jlRollbackHomePoll=__jojo_live.jlRollbackHomePoll,
jlRollbackInit=__jojo_live.jlRollbackInit,
jl171Tag=__jojo_live.jl171Tag,
jl171IsScoped=__jojo_live.jl171IsScoped,
jl171Matches=__jojo_live.jl171Matches,
jl171Sources=__jojo_live.jl171Sources,
jl171CurrentSources=__jojo_live.jl171CurrentSources,
jl171SourceTitle=__jojo_live.jl171SourceTitle,
jl171Open=__jojo_live.jl171Open,
jl171RefreshEditor=__jojo_live.jl171RefreshEditor,
jl171Init=__jojo_live.jl171Init,
jl17DedupUpcoming=__jojo_live.jl17DedupUpcoming,
jl17UpcomingArt=__jojo_live.jl17UpcomingArt,
jl17LogoArt=__jojo_live.jl17LogoArt,
jl17ServerButtons=__jojo_live.jl17ServerButtons,
jl17AdminTabs=__jojo_live.jl17AdminTabs,
jl17OpenAdmin=__jojo_live.jl17OpenAdmin,
jl17LogAction=__jojo_live.jl17LogAction,
jl17DrawLog=__jojo_live.jl17DrawLog,
jl17Init=__jojo_live.jl17Init,
jl172Update=__jojo_live.jl172Update,
jl172DrawInfo=__jojo_live.jl172DrawInfo,
jl174RefreshReuse=__jojo_live.jl174RefreshReuse,
jl174EditGeneral=__jojo_live.jl174EditGeneral,
jl174CancelGeneral=__jojo_live.jl174CancelGeneral,
jl174Init=__jojo_live.jl174Init,
jl174RememberAgenda=__jojo_live.jl174RememberAgenda,
jl174LiveNav=__jojo_live.jl174LiveNav,
jl175Duplicate=__jojo_live.jl175Duplicate,
jl175DrawRating=__jojo_live.jl175DrawRating,
jl175Vote=__jojo_live.jl175Vote,
jl176FrameControls=__jojo_live.jl176FrameControls;
const __jojo_account=create_account(__jojoRuntime);
var jojoGetChatApi=__jojo_account.jojoGetChatApi,
jojoPrivateKey=__jojo_account.jojoPrivateKey,
jojoIsAdmin=__jojo_account.jojoIsAdmin,
jojoAccount=__jojo_account.jojoAccount,
jojoSetMember=__jojo_account.jojoSetMember,
jojoLoadMemberPrefs=__jojo_account.jojoLoadMemberPrefs,
jojoLocalLogout=__jojo_account.jojoLocalLogout,
jojoCheckMember=__jojo_account.jojoCheckMember,
jojoStartAccount=__jojo_account.jojoStartAccount,
jojoLogout=__jojo_account.jojoLogout,
jojoAvatarImage=__jojo_account.jojoAvatarImage,
jojoChatText=__jojo_account.jojoChatText,
jojoPreviewAvatar=__jojo_account.jojoPreviewAvatar,
jojoShowProfile=__jojo_account.jojoShowProfile,
jojoLoadReferralInfo=__jojo_account.jojoLoadReferralInfo,
jojoLoadMyRequests=__jojo_account.jojoLoadMyRequests,
jojoOpenRequests=__jojo_account.jojoOpenRequests,
jojoResizeAvatar=__jojo_account.jojoResizeAvatar,
jojoMemberLine=__jojo_account.jojoMemberLine,
jojoRefreshMembers=__jojo_account.jojoRefreshMembers,
jojoManage=__jojo_account.jojoManage,
jojoInboxSend=__jojo_account.jojoInboxSend,
jojoInitMembers=__jojo_account.jojoInitMembers,
jl17WatchData=__jojo_account.jl17WatchData,
jl17Persist=__jojo_account.jl17Persist,
jl17Measure=__jojo_account.jl17Measure,
jl17Duration=__jojo_account.jl17Duration,
jl17ProfileDraw=__jojo_account.jl17ProfileDraw;
window.__jojoInboxSend=(payload)=>jojoInboxSend(payload);
const __jojo_community=create_community(__jojoRuntime);
var jcButton=__jojo_community.jcButton,
jcField=__jojo_community.jcField,
jcSelect=__jojo_community.jcSelect,
jcCheck=__jojo_community.jcCheck,
jcDialog=__jojo_community.jcDialog,
jcError=__jojo_community.jcError,
jcMeta=__jojo_community.jcMeta,
jcFmt=__jojo_community.jcFmt,
jcScore=__jojo_community.jcScore,
jcCall=__jojo_community.jcCall,
jcReviewControl=__jojo_community.jcReviewControl,
jcOpenEvent=__jojo_community.jcOpenEvent,
jcShowEvent=__jojo_community.jcShowEvent,
jcEditCard=__jojo_community.jcEditCard,
jcRatingBadge=__jojo_community.jcRatingBadge,
jcRefreshSummaries=__jojo_community.jcRefreshSummaries,
jc182Ref=__jojo_community.jc182Ref,
jc182FindCritic=__jojo_community.jc182FindCritic,
jc182Meltzer=__jojo_community.jc182Meltzer,
jcRank=__jojo_community.jcRank,
jcProfileOpen=__jojo_community.jcProfileOpen,
jcProfileDraw=__jojo_community.jcProfileDraw,
jcProfileEdit=__jojo_community.jcProfileEdit,
jcExport=__jojo_community.jcExport,
jcSyncCatalogue=__jojo_community.jcSyncCatalogue,
jcAdmin=__jojo_community.jcAdmin,
jcGifMessage=__jojo_community.jcGifMessage,
jcGifPicker=__jojo_community.jcGifPicker,
jcAttachChat=__jojo_community.jcAttachChat,
jcMeasure=__jojo_community.jcMeasure,
jcFlushWatch=__jojo_community.jcFlushWatch,
jc181PlayerLayout=__jojo_community.jc181PlayerLayout,
jcReportSource=__jojo_community.jcReportSource,
jc181CardsAdmin=__jojo_community.jc181CardsAdmin,
jcInit=__jojo_community.jcInit;
let pfAdminModuleJob=null;
function pfLoadAdminModule(){if(!pfAdminModuleJob)pfAdminModuleJob=import('./admin-panels.js?v=20261213pending-shows1').then(m=>{let a=m.create_admin_panels(__jojoRuntime);initMonitorManual=a.initMonitorManual;initFillPhotos=a.initFillPhotos;initAutoMatchSync=a.initAutoMatchSync;initLinkHealth=a.initLinkHealth;initReviewPanel=a.initReviewPanel;loadMonitorStatus=a.loadMonitorStatus;initPpvAudit=a.initPpvAudit;initRecentLinksAudit=a.initRecentLinksAudit;}).catch(e=>{pfAdminModuleJob=null;throw e});return pfAdminModuleJob}

const mainCodes=['wwe','wcw','ecw','tna','roh','njpw','nxt','aew','lucha','stardom'];
var codes=[...mainCodes,...Object.keys(selectiveCompanies)];
var names={...selectiveCompanies,other:'Outras companhias',all:'TODAS',wwe:'WWE',wcw:'WCW',ecw:'ECW',tna:'TNA',roh:'ROH',njpw:'NJPW',nxt:'NXT',aew:'AEW',lucha:'LUCHA UNDERGROUND',stardom:'STARDOM'};
var $=function(id){return document.getElementById(id)};
var state={company:'',rows:[],filtered:[],queue:[],limit:80,current:null,source:null,partIndex:0,cache:{},lastFocus:null,autoNext:true,updates:[],resumeSeconds:0,lastWatchSave:0,brokenSources:{},eventEdits:{},manualPpvs:{},eventEditApi:'',approvedSources:{},approvalsLive:false};
var $companies=$('companies'),$results=$('results'),$status=$('status');
var pfBootReady=null,pfPickGeneration=0,pfHomeIndex=null,pfHomeIndexJob=null,pfPreview=false,pfFullHome=false,pfHomeLoading=null;
var pfCatalogueJobs=new Map(),pfNetworkQueue=[],pfNetworkActive=0,pfAdminStarted=false,pfAdminRefresh=null,pfAdminJob=null,pfNJPWRows=[];
const pfBRDate=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
const pfBRDateTime=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});
function pfLimited(task){return new Promise((resolve,reject)=>{pfNetworkQueue.push({task,resolve,reject});pfDrain()})}
function pfDrain(){while(pfNetworkActive<3&&pfNetworkQueue.length){let j=pfNetworkQueue.shift();pfNetworkActive++;Promise.resolve().then(j.task).then(j.resolve,j.reject).finally(()=>{pfNetworkActive--;pfDrain()})}}
function pfReadJson(url,options={}){const timeout=options.timeout||15000,ctl=new AbortController();let timedOut=false;const t=setTimeout(()=>{timedOut=true;ctl.abort()},timeout);return fetch(url,{cache:options.cache||'no-cache',credentials:options.credentials||'same-origin',signal:ctl.signal}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).catch(error=>{if(timedOut)throw Error('Tempo limite de '+Math.ceil(timeout/1000)+'s ao carregar o catálogo: '+url);throw error}).finally(()=>clearTimeout(t))}
var pfConfig=null,pfConfigJob=null,pfConfigAt=0;
function pfMonitorConfig(){if(pfConfig&&Date.now()-pfConfigAt<60000)return Promise.resolve(pfConfig);if(!pfConfigJob)pfConfigJob=pfReadJson('https://jojomds11.github.io/wrestling-chronology-feed/config/monitor_api.json',{timeout:10000,credentials:'omit',cache:'no-store'}).then(d=>{pfConfig=d;pfConfigAt=Date.now();return d}).finally(()=>{pfConfigJob=null});return pfConfigJob}
function pfLoadHomeIndex(){if(pfHomeIndex)return Promise.resolve(pfHomeIndex);if(!pfHomeIndexJob)pfHomeIndexJob=pfReadJson('./assets/fast-home.json').then(d=>{if(d.schema!==1||!mainCodes.filter(c=>c!=='stardom').every(c=>Array.isArray(d.companies?.[c])))throw Error('Índice rápido incompatível');pfHomeIndex={...d.companies,stardom:d.companies.stardom||[],...Object.fromEntries(Object.keys(selectiveCompanies).map(c=>[c,[]]))};jojoUpdateFavoriteCompanyBadges(pfHomeIndex);return pfHomeIndex}).finally(()=>{pfHomeIndexJob=null});return pfHomeIndexJob}
function pfHome(){if(stView!=='home')return Promise.resolve();if(state.company==='all'&&state.rows.length){stRenderHome();renderUpcoming();return Promise.resolve(state.rows)}if(pfHomeLoading&&pfHomeLoading.generation===pfPickGeneration)return pfHomeLoading;let job=pick('all',!pfFullHome);job.generation=pfPickGeneration;pfHomeLoading=job;return job.finally(()=>{if(pfHomeLoading===job)pfHomeLoading=null})}
let refreshing1940=false;
async function refresh1940(){if(refreshing1940||!jojoIsAdmin())return;const b=$('jojoRefresh1940');refreshing1940=true;b.disabled=true;b.textContent='Atualizando…';const token=jojoMemberSession?.token;const prevEdits=state.eventEdits,prevManual=state.manualPpvs,prevApproved=state.approvedSources;try{await Promise.all([loadEventEdits(),fetchUpdates(),jojoLoadMirrors()]);if(token!==jojoMemberSession?.token)return;if(!state.jl182EditsFresh){state.eventEdits=prevEdits;state.manualPpvs=prevManual;state.approvedSources=prevApproved;throw Error('Oracle indisponível; dados anteriores preservados.')}await Promise.allSettled([...pfCatalogueJobs.values()]);state.cache={};pfHomeIndex=null;pfHomeIndexJob=null;pfFullHome=false;for(const r of [...state.rows,...stAllRows,...state.updates])applyEventEditRow(r);if(stView==='library'||stView==='home'){const view=stView,co=state.company||'all',filters=['year','search','showFilter','order'].map(id=>[id,$(id)?.value]);await pick(view==='home'?'all':co,view==='home');if(token!==jojoMemberSession?.token)return;if(stView===view){for(const [id,value] of filters)if($(id)&&value!=null)$(id).value=value;apply()}}else if(stView==='admin'){await loadMonitorStatus();if(pfAdminRefresh)await pfAdminRefresh();stAdminStats();document.dispatchEvent(new Event('jojo1940-refresh'));if($('jl17AdminDialog')?.open)await jojoLiveFetch();}else if(stView==='live'){await jojoLiveFetch()}b.textContent='✓ Atualizado';}catch(e){b.textContent='Falha ao atualizar';b.title=e.message;}finally{refreshing1940=false;b.disabled=false;setTimeout(()=>{if(!refreshing1940)b.textContent='↻ Atualizar site'},2500)}}
function pfAdminClickGuard(){document.addEventListener('click',e=>{if(pfAdminStarted||!jojoIsAdmin())return;let b=e.target.closest?.('button');if(b?.id==='jl1917Open'||b?.id==='jl1917Refresh'||b?.id==='jl1917Close')return;if(!b||!(b.closest('#stAdminPage')||['autoMatchOpen','ppvAuditOpen','monitorRefresh','fillPhotos'].includes(b.id)))return;e.preventDefault();e.stopImmediatePropagation();pfAdminInit().then(()=>{if(pfAdminStarted&&jojoIsAdmin()&&b.isConnected&&!b.disabled)b.click()}).catch(err=>alert('Admin: '+err.message))},true)}
function pfAdminVisible(){return jojoIsAdmin()&&!document.hidden&&(stView==='admin'||$('reviewPanel').open)}
function pfAdminInit(){if(!jojoIsAdmin())return Promise.resolve();if(pfAdminStarted)return Promise.resolve();if(pfAdminJob)return pfAdminJob;pfAdminJob=pfLoadAdminModule().then(()=>{if(!jojoIsAdmin())return;initMonitorManual();initRecentLinksAudit();initReviewPanel();initAutoMatchSync();initFillPhotos();initLinkHealth();initPpvAudit();jl179Init();jl16Init();jl13Init();installAuditFilters(__jojoRuntime);$('monitorRefresh').addEventListener('click',loadMonitorStatus);pfAdminStarted=true;}).finally(()=>{pfAdminJob=null});return pfAdminJob}
function pfAdminEnter(){if(!jojoIsAdmin())return;loadTrustedSites();pfAdminInit().then(()=>{if(!jojoIsAdmin()||stView!=='admin')return;loadMonitorStatus();if(pfAdminRefresh)pfAdminRefresh();stAdminStats()}).catch(e=>txt($('monitorMeta'),'Falha ao carregar Admin: '+e.message))}
function pfFullCatalogues(){return Promise.all(codes.map(fetchCompany))}
function pfLibraryChoice(){try{let v=localStorage.getItem(jojoPrivateKey('pf_library_company_v190'));if(v==='all'||v==='other'||codes.includes(v))return v;let old=localStorage.getItem(jojoPrivateKey('wc_company'));if(codes.includes(old))return old}catch(e){}return jojoPrefs.companies.length===1?jojoPrefs.companies[0]:'wwe'}
function pfChooseLibrary(code){try{localStorage.setItem(jojoPrivateKey('pf_library_company_v190'),code)}catch(e){}const job=pick(code,false);if(code!=='all')job.then(()=>{if(pfHomeIndex)jojoUpdateFavoriteCompanyBadges(pfHomeIndex,code)}).catch(()=>{});return job}


function txt(el,value){el.textContent=String(value==null?'':value);return el}
function el(tag,className,value){var e=document.createElement(tag);if(className)e.className=className;if(value!==undefined)txt(e,value);return e}
function https(url){try{var u=new URL(url,location.href);return u.protocol==='https:'?u.href:''}catch(e){return ''}}
// Admin session: short-lived random bearer stored per browser tab, not the Master Key.
// The server validates this bearer for the existing admin routes and revokes it on Sair.
var JOJO_ADMIN_SESSION_KEY='jojo_master_admin_session_v1';
var jojoNativeFetch=window.fetch.bind(window);
var jojoAuthRoutes=new Set(['/request','/approve','/sync/request','/links/request',
 '/review/action','/event/edit','/events/create','/ppvs/request','/links/resolve','/review/metadata','/ppvs/resolve','/ppvs/create','/thumbnails/fill','/thumbnails/upload','/sources/add','/sources/manage']);
function jojoGetMasterSession(){
 if(jojoMemberSession&&jojoIsAdmin()&&jojoMemberSession.expiresAt>Date.now()&&jojoAccountBase)return {token:jojoMemberSession.token,expiresAt:jojoMemberSession.expiresAt,base:jojoAccountBase};
 if(jojoMember)return null;
 try{if(sessionStorage.getItem('wc_access_v2')!=='ok')return null;
 var s=JSON.parse(sessionStorage.getItem(JOJO_ADMIN_SESSION_KEY)||'null');
 if(s&&typeof s.token==='string'&&/^js1_[A-Za-z0-9_-]{40,90}$/.test(s.token)&&
 Number(s.expiresAt)>Date.now()+3000&&/^https:\/\/[^\s/?#]+$/.test(s.base||''))return s;
 }catch(e){}return null
}
function jojoClearMasterSession(revoke){
 var s=jojoGetMasterSession();
 try{sessionStorage.removeItem(JOJO_ADMIN_SESSION_KEY)}catch(e){}
 if(revoke&&s){jojoNativeFetch(s.base+'/api/jojo-monitor/auth/logout',{method:'POST',
  cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({token:s.token})}).catch(function(){})}
 jojoRefreshMasterSessionUI();
}
function jojoPromptMaster(message){var s=jojoGetMasterSession();return s?s.token:''}
function jojoRefreshMasterSessionUI(){
 var active=jojoGetMasterSession();
 ['monitorKey','amSyncKey','linkHealthKey','candidateMetaKey','reviewKey','eventEditKey','ppvAuditKey','ppvMissingCreateKey','reviewSourceKey'].forEach(function(id){
  var input=$(id);if(!input)return;var label=input.closest('label'),dlg=input.closest('dialog');
  if(input.dataset.jojoRequiredOriginal===undefined)
   input.dataset.jojoRequiredOriginal=input.required?'1':'0';
  // A hidden password field must not block native form validation while the
  // current tab already has a verified Master Key session.
  input.required=active?false:input.dataset.jojoRequiredOriginal==='1';
  if(label){label.hidden=!!active;label.style.display=active?'none':'';}else if(id==='reviewSourceKey'){input.hidden=!!active;input.style.display=active?'none':'';if(active)input.value=active.token;}
  if(id==='amSyncKey'){
   input.disabled=!!active;
   if(active)input.value='';
  }else if(active&&dlg&&dlg.open)input.value=active.token;
  var note=dlg&&dlg.querySelector('.jojoMasterSessionNote');
  if(!note&&dlg&&label){note=el('div','jojoMasterSessionNote');label.after(note)}
  if(note){note.hidden=!active;note.textContent=active?'🔓 Master Key autorizada nesta sessão · nenhuma senha será solicitada novamente.':''}
 });
}
// Watch dialogs opening AFTER their existing click handlers clear the password input.
if(window.MutationObserver){var jojoMasterObserver=new MutationObserver(jojoRefreshMasterSessionUI);
 ['monitorAuthDialog','amSyncDialog','linkHealthDialog','candidateMetaDialog','reviewDialog','eventEditDialog','ppvAuditRunDialog','ppvMissingCreateDialog'].forEach(function(id){
  var dlg=$(id);if(dlg)jojoMasterObserver.observe(dlg,{attributes:true,attributeFilter:['open']})
 })}
window.fetch=function(resource,opts){
 if(typeof resource==='string'&&String(opts?.method||'GET').toUpperCase()==='GET'){
  try{const u=new URL(resource,location.href),ms=jojoMemberSession,adminSession=jojoGetMasterSession(),token=ms?.token&&jojoIsAdmin()?ms.token:adminSession?.token,base=adminSession?.base||jojoAccountBase;
   const routes=new Set(['/archive/item','/archive/search','/review/metadata','/review/state','/links/status','/candidates','/report','/ppvs/resolved','/ppvs/status','/sync/status','/status']);
   if(token&&base&&u.protocol==='https:'&&u.origin===new URL(base).origin&&routes.has(u.pathname.slice('/api/jojo-monitor'.length))&&u.pathname.startsWith('/api/jojo-monitor/')){
    const headers=new Headers(opts?.headers||{});headers.set('Authorization','Bearer '+token);return jojoNativeFetch(resource,{...opts,headers,redirect:'error'});
   }
  }catch(e){}
 }

 if(!opts||String(opts.method||'GET').toUpperCase()!=='POST'||typeof resource!=='string')return jojoNativeFetch(resource,opts);
 var uri,body;
 try{uri=new URL(resource,location.href);
 if(uri.protocol!=='https:'||!uri.pathname.startsWith('/api/jojo-monitor/'))return jojoNativeFetch(resource,opts);
 if(!jojoAuthRoutes.has(uri.pathname.slice('/api/jojo-monitor'.length)))return jojoNativeFetch(resource,opts);
 body=JSON.parse(opts.body||'');if(!body||typeof body!=='object'||!Object.prototype.hasOwnProperty.call(body,'key'))return jojoNativeFetch(resource,opts)
 }catch(e){return jojoNativeFetch(resource,opts)}
 var saved=jojoGetMasterSession(),plain=typeof body.key==='string'?body.key:'';
 function execute(token){body.key=token;return jojoNativeFetch(resource,Object.assign({},opts,{body:JSON.stringify(body)})).then(function(resp){
  if(resp.status===401&&jojoGetMasterSession())jojoClearMasterSession(false);
  return resp
 })}
 if(saved&&saved.base===uri.origin)return execute(saved.token);if(jojoMember)return Promise.resolve(new Response(JSON.stringify({message:jojoIsAdmin()?'Sessão administrativa inválida ou expirada. Entre novamente na conta.':'Apenas administradores'}),{status:jojoIsAdmin()?401:403,headers:{'Content-Type':'application/json'}}));
 if(jojoMember||!plain)return jojoNativeFetch(resource,opts);
 return jojoNativeFetch(uri.origin+'/api/jojo-monitor/auth/session',{method:'POST',cache:'no-store',credentials:'omit',
  headers:{'Content-Type':'application/json'},body:JSON.stringify({key:plain})}).then(function(resp){
  if(!resp.ok)return resp;
  return resp.json().then(function(data){
   if(!data||!/^js1_[A-Za-z0-9_-]{40,90}$/.test(data.sessionToken||''))throw Error('Servidor não retornou uma sessão administrativa válida');
   var until=Number(data.expiresAt);
   if(!Number.isFinite(until)||until<=Date.now())throw Error('Sessão administrativa expirou');
   try{sessionStorage.setItem(JOJO_ADMIN_SESSION_KEY,JSON.stringify({token:data.sessionToken,expiresAt:until,base:uri.origin}))}catch(e){}
   jojoRefreshMasterSessionUI();return execute(data.sessionToken)
  })
 })
};
/* Never leave a black, empty poster. This is an original typographic placeholder,
   replaced by a source thumbnail when one is available. */
/* jojoFallbackPoster → home.js */
/* jojoSetPoster → home.js */

function clean(str){return String(str||'').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function saveCompany(c){try{localStorage.setItem(jojoPrivateKey('wc_company'),c)}catch(e){}}
function remember(id){try{localStorage.setItem(jojoPrivateKey('wc_last'),id)}catch(e){}}
function last(){try{return localStorage.getItem(jojoPrivateKey('wc_last'))||''}catch(e){return ''}}
function status(s){txt($status,s)}
var WATCH_STORAGE='jojo_continue_v1';
function watchId(r){return (r._company||r.company||state.company)+'|'+(r.id||((r.date||'')+'|'+(r.title||'')))}
function loadWatch(){try{var raw=JSON.parse(localStorage.getItem(jojoPrivateKey(WATCH_STORAGE))||'[]');return Array.isArray(raw)?raw.filter(function(x){return x&&typeof x.key==='string'&&codes.indexOf(x.company)>=0}).slice(0,30):[]}catch(e){return []}}
function storeWatch(rows){try{localStorage.setItem(jojoPrivateKey(WATCH_STORAGE),JSON.stringify(rows.slice(0,25)))}catch(e){}renderContinue()}
function removeWatch(key){storeWatch(loadWatch().filter(function(x){return x.key!==key}))}
/* formatSeconds → player.js */
/* saveWatch → player.js */
/* renderContinue → player.js */

/* setYearOptions → catalogue.js */
/* updateYearRail → catalogue.js */
/* selectYear → catalogue.js */


/* loadTrustedSites → home.js */


/* initMonitorManual → admin-panels.js */

/* initFillPhotos → admin-panels.js */

/* initAutoMatchSync → admin-panels.js */

/* initLinkHealth → admin-panels.js */

var jojoRenderEventCandidates=function(){};
var jojoFindCoverCandidates=async function(r){await pfAdminInit();if(jojoIsAdmin()&&pfAdminStarted)return jojoFindCoverCandidates(r);return []};
var jl164MonitorCandidates=async function(){return {items:[],error:true}};
/* jojoCoverChoices → editor-audit.js */
// Cover search 1.7.8: require episode identity, not just promotion/year.
/* jl178CoverNorm → editor-audit.js */
const jl178Months=[['january','jan','janeiro'],['february','feb','fevereiro','fev'],['march','mar','marco'],['april','apr','abril','abr'],['may','maio','mai'],['june','jun','junho'],['july','jul','julho'],['august','aug','agosto','ago'],['september','sep','sept','setembro','set'],['october','oct','outubro','out'],['november','nov','novembro'],['december','dec','dezembro','dez']];
/* jl178CoverDates → editor-audit.js */
/* jl178CoverIdentity → editor-audit.js */
/* jl178CoverQuery → editor-audit.js */
/* jl178CoverRank → editor-audit.js */

// 1.7.9: episode identity for archived series; generic art is never represented as episode art.
/* jl179Lucha → editor-audit.js */
/* jl179Episode → editor-audit.js */
/* jl179CoverQueries → editor-audit.js */
/* jl179EpisodePairs → editor-audit.js */
/* jl179CoverMetadata → editor-audit.js */
/* jl179CoverRank → editor-audit.js */
/* jl179GenericRank → editor-audit.js */
/* jl179SearchCovers → editor-audit.js */

/* jojoMagicCover → editor-audit.js */

/* jojoEventMatch → editor-audit.js */
/* initReviewPanel → admin-panels.js */
/* loadMonitorStatus → admin-panels.js */
var jojoScheduleFix={events:[],suppressedForecasts:[]};
/* jojoScheduleSuppressed → catalogue.js */
/* jojoReconcileSchedule → catalogue.js */
/* jojoFetchSchedule → catalogue.js */
/* fetchUpdates → catalogue.js */
/* jojo12ConfirmNxt → catalogue.js */
/* isPpv → catalogue.js */
/* mergeUpdates → catalogue.js */ 
/* mergeManualPpvs → catalogue.js */
// Agenda: cada programa semanal só mostra o episódio MAIS PRÓXIMO nos próximos 7 dias.
// PPV/PLE futuro só aparece no mês corrente. Eventos passados e vídeos já ligados são preservados.
var pfLocalDates=new Map(),pfLocalDay='';
/* localISODate → catalogue.js */
/* weeklyBucket → catalogue.js */
/* nextWeeklyByShow → catalogue.js */
/* scheduledVisible → catalogue.js */
/* renderUpcoming → catalogue.js */
const jl16Catalogue=[{"id":"lucha:s01e01","company":"lucha","season":1,"episode":1,"year":2014,"date":"2014-10-29","title":"S01E01 · Welcome to the Temple","show":"Season 1","episodeTitle":"Welcome to the Temple","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 1"},{"id":"lucha:s01e02","company":"lucha","season":1,"episode":2,"year":2014,"date":"2014-11-05","title":"S01E02 · Los Demonios","show":"Season 1","episodeTitle":"Los Demonios","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 2"},{"id":"lucha:s01e03","company":"lucha","season":1,"episode":3,"year":2014,"date":"2014-11-12","title":"S01E03 · Crossing the Border","show":"Season 1","episodeTitle":"Crossing the Border","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 3"},{"id":"lucha:s01e04","company":"lucha","season":1,"episode":4,"year":2014,"date":"2014-11-19","title":"S01E04 · Thrill of the Hunt","show":"Season 1","episodeTitle":"Thrill of the Hunt","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 4"},{"id":"lucha:s01e05","company":"lucha","season":1,"episode":5,"year":2014,"date":"2014-11-26","title":"S01E05 · Boyle Heights Street Fight","show":"Season 1","episodeTitle":"Boyle Heights Street Fight","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 5"},{"id":"lucha:s01e06","company":"lucha","season":1,"episode":6,"year":2014,"date":"2014-12-03","title":"S01E06 · The Key","show":"Season 1","episodeTitle":"The Key","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 6"},{"id":"lucha:s01e07","company":"lucha","season":1,"episode":7,"year":2014,"date":"2014-12-10","title":"S01E07 · The Top of the Ladder","show":"Season 1","episodeTitle":"The Top of the Ladder","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 7"},{"id":"lucha:s01e08","company":"lucha","season":1,"episode":8,"year":2014,"date":"2014-12-17","title":"S01E08 · A Unique Opportunity","show":"Season 1","episodeTitle":"A Unique Opportunity","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 8"},{"id":"lucha:s01e09","company":"lucha","season":1,"episode":9,"year":2015,"date":"2015-01-07","title":"S01E09 · Aztec Warfare","show":"Season 1","episodeTitle":"Aztec Warfare","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 9"},{"id":"lucha:s01e10","company":"lucha","season":1,"episode":10,"year":2015,"date":"2015-01-14","title":"S01E10 · Law of the Jungle","show":"Season 1","episodeTitle":"Law of the Jungle","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 10"},{"id":"lucha:s01e11","company":"lucha","season":1,"episode":11,"year":2015,"date":"2015-01-21","title":"S01E11 · Last Luchador Standing","show":"Season 1","episodeTitle":"Last Luchador Standing","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 11"},{"id":"lucha:s01e12","company":"lucha","season":1,"episode":12,"year":2015,"date":"2015-01-28","title":"S01E12 · They Call Him Cage","show":"Season 1","episodeTitle":"They Call Him Cage","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 12"},{"id":"lucha:s01e13","company":"lucha","season":1,"episode":13,"year":2015,"date":"2015-02-04","title":"S01E13 · Johnny Mundo vs The Machine (aka Unexpected Guests)","show":"Season 1","episodeTitle":"Johnny Mundo vs The Machine (aka Unexpected Guests)","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 13"},{"id":"lucha:s01e14","company":"lucha","season":1,"episode":14,"year":2015,"date":"2015-02-11","title":"S01E14 · A Shot of El Patrón","show":"Season 1","episodeTitle":"A Shot of El Patrón","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 14"},{"id":"lucha:s01e15","company":"lucha","season":1,"episode":15,"year":2015,"date":"2015-02-18","title":"S01E15 · Eye for an Eye","show":"Season 1","episodeTitle":"Eye for an Eye","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 15"},{"id":"lucha:s01e16","company":"lucha","season":1,"episode":16,"year":2015,"date":"2015-02-25","title":"S01E16 · Caged Animals","show":"Season 1","episodeTitle":"Caged Animals","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 16"},{"id":"lucha:s01e17","company":"lucha","season":1,"episode":17,"year":2015,"date":"2015-03-04","title":"S01E17 · A War Started in Mexico...","show":"Season 1","episodeTitle":"A War Started in Mexico...","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 17"},{"id":"lucha:s01e18","company":"lucha","season":1,"episode":18,"year":2015,"date":"2015-03-11","title":"S01E18 · No Escape","show":"Season 1","episodeTitle":"No Escape","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 18"},{"id":"lucha:s01e19","company":"lucha","season":1,"episode":19,"year":2015,"date":"2015-03-18","title":"S01E19 · Grave Consequences","show":"Season 1","episodeTitle":"Grave Consequences","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 19"},{"id":"lucha:s01e20","company":"lucha","season":1,"episode":20,"year":2015,"date":"2015-03-25","title":"S01E20 · The Art of War","show":"Season 1","episodeTitle":"The Art of War","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 20"},{"id":"lucha:s01e21","company":"lucha","season":1,"episode":21,"year":2015,"date":"2015-04-01","title":"S01E21 · Uno! Dos! Tres!","show":"Season 1","episodeTitle":"Uno! Dos! Tres!","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 21"},{"id":"lucha:s01e22","company":"lucha","season":1,"episode":22,"year":2015,"date":"2015-04-08","title":"S01E22 · Mask vs. Mask","show":"Season 1","episodeTitle":"Mask vs. Mask","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 22"},{"id":"lucha:s01e23","company":"lucha","season":1,"episode":23,"year":2015,"date":"2015-04-15","title":"S01E23 · Fire in the Cosmos","show":"Season 1","episodeTitle":"Fire in the Cosmos","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 23"},{"id":"lucha:s01e24","company":"lucha","season":1,"episode":24,"year":2015,"date":"2015-04-22","title":"S01E24 · Trios Champions","show":"Season 1","episodeTitle":"Trios Champions","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 24"},{"id":"lucha:s01e25","company":"lucha","season":1,"episode":25,"year":2015,"date":"2015-04-29","title":"S01E25 · The Way of the Drago","show":"Season 1","episodeTitle":"The Way of the Drago","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 25"},{"id":"lucha:s01e26","company":"lucha","season":1,"episode":26,"year":2015,"date":"2015-05-06","title":"S01E26 · The Best in the Business","show":"Season 1","episodeTitle":"The Best in the Business","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 26"},{"id":"lucha:s01e27","company":"lucha","season":1,"episode":27,"year":2015,"date":"2015-05-13","title":"S01E27 · Ancient Medallions","show":"Season 1","episodeTitle":"Ancient Medallions","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 27"},{"id":"lucha:s01e28","company":"lucha","season":1,"episode":28,"year":2015,"date":"2015-05-20","title":"S01E28 · Shoots and Ladders","show":"Season 1","episodeTitle":"Shoots and Ladders","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 28"},{"id":"lucha:s01e29","company":"lucha","season":1,"episode":29,"year":2015,"date":"2015-05-27","title":"S01E29 · Fight to the Death","show":"Season 1","episodeTitle":"Fight to the Death","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 29"},{"id":"lucha:s01e30","company":"lucha","season":1,"episode":30,"year":2015,"date":"2015-06-03","title":"S01E30 · Submit to the Master","show":"Season 1","episodeTitle":"Submit to the Master","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 30"},{"id":"lucha:s01e31","company":"lucha","season":1,"episode":31,"year":2015,"date":"2015-06-10","title":"S01E31 · The Desolation of Drago","show":"Season 1","episodeTitle":"The Desolation of Drago","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 31"},{"id":"lucha:s01e32","company":"lucha","season":1,"episode":32,"year":2015,"date":"2015-06-17","title":"S01E32 · All Night Long","show":"Season 1","episodeTitle":"All Night Long","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 32"},{"id":"lucha:s01e33","company":"lucha","season":1,"episode":33,"year":2015,"date":"2015-06-24","title":"S01E33 · Death vs. The Dragon","show":"Season 1","episodeTitle":"Death vs. The Dragon","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 33"},{"id":"lucha:s01e34","company":"lucha","season":1,"episode":34,"year":2015,"date":"2015-07-01","title":"S01E34 · Gold and Guerreros","show":"Season 1","episodeTitle":"Gold and Guerreros","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 34"},{"id":"lucha:s01e35","company":"lucha","season":1,"episode":35,"year":2015,"date":"2015-07-08","title":"S01E35 · Fuel to the Fire","show":"Season 1","episodeTitle":"Fuel to the Fire","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 35"},{"id":"lucha:s01e36","company":"lucha","season":1,"episode":36,"year":2015,"date":"2015-07-15","title":"S01E36 · The Beginning of the End","show":"Season 1","episodeTitle":"The Beginning of the End","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 36"},{"id":"lucha:s01e37","company":"lucha","season":1,"episode":37,"year":2015,"date":"2015-07-22","title":"S01E37 · PenUltimaLucha","show":"Season 1","episodeTitle":"PenUltimaLucha","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 37"},{"id":"lucha:s01e38","company":"lucha","season":1,"episode":38,"year":2015,"date":"2015-07-29","title":"S01E38 · Ultima Lucha: Part 1","show":"Season 1","episodeTitle":"Ultima Lucha: Part 1","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 38"},{"id":"lucha:s01e39","company":"lucha","season":1,"episode":39,"year":2015,"date":"2015-08-05","title":"S01E39 · Ultima Lucha: Part 2","show":"Season 1","episodeTitle":"Ultima Lucha: Part 2","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 1 · Episódio 39"},{"id":"lucha:s02e01","company":"lucha","season":2,"episode":1,"year":2016,"date":"2016-01-27","title":"S02E01 · A Much Darker Place","show":"Season 2","episodeTitle":"A Much Darker Place","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 1"},{"id":"lucha:s02e02","company":"lucha","season":2,"episode":2,"year":2016,"date":"2016-02-03","title":"S02E02 · The Dark & The Mysterious","show":"Season 2","episodeTitle":"The Dark & The Mysterious","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 2"},{"id":"lucha:s02e03","company":"lucha","season":2,"episode":3,"year":2016,"date":"2016-02-10","title":"S02E03 · The Hunt is on...","show":"Season 2","episodeTitle":"The Hunt is on...","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 3"},{"id":"lucha:s02e04","company":"lucha","season":2,"episode":4,"year":2016,"date":"2016-02-17","title":"S02E04 · Cero Miedo","show":"Season 2","episodeTitle":"Cero Miedo","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 4"},{"id":"lucha:s02e05","company":"lucha","season":2,"episode":5,"year":2016,"date":"2016-02-24","title":"S02E05 · The Machine","show":"Season 2","episodeTitle":"The Machine","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 5"},{"id":"lucha:s02e06","company":"lucha","season":2,"episode":6,"year":2016,"date":"2016-03-02","title":"S02E06 · Gift of the Gods Ladder Match","show":"Season 2","episodeTitle":"Gift of the Gods Ladder Match","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 6"},{"id":"lucha:s02e07","company":"lucha","season":2,"episode":7,"year":2016,"date":"2016-03-09","title":"S02E07 · Death Comes in Threes","show":"Season 2","episodeTitle":"Death Comes in Threes","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 7"},{"id":"lucha:s02e08","company":"lucha","season":2,"episode":8,"year":2016,"date":"2016-03-16","title":"S02E08 · Life After Death","show":"Season 2","episodeTitle":"Life After Death","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 8"},{"id":"lucha:s02e09","company":"lucha","season":2,"episode":9,"year":2016,"date":"2016-03-23","title":"S02E09 · Aztec Warfare II","show":"Season 2","episodeTitle":"Aztec Warfare II","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 9"},{"id":"lucha:s02e10","company":"lucha","season":2,"episode":10,"year":2016,"date":"2016-03-30","title":"S02E10 · El Jefe is Back","show":"Season 2","episodeTitle":"El Jefe is Back","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 10"},{"id":"lucha:s02e11","company":"lucha","season":2,"episode":11,"year":2016,"date":"2016-04-06","title":"S02E11 · Bird of War","show":"Season 2","episodeTitle":"Bird of War","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 11"},{"id":"lucha:s02e12","company":"lucha","season":2,"episode":12,"year":2016,"date":"2016-04-13","title":"S02E12 · Three’s a Crowd","show":"Season 2","episodeTitle":"Three’s a Crowd","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 12"},{"id":"lucha:s02e13","company":"lucha","season":2,"episode":13,"year":2016,"date":"2016-04-20","title":"S02E13 · Monster Meets Monster","show":"Season 2","episodeTitle":"Monster Meets Monster","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 13"},{"id":"lucha:s02e14","company":"lucha","season":2,"episode":14,"year":2016,"date":"2016-04-27","title":"S02E14 · Cage in a Cage","show":"Season 2","episodeTitle":"Cage in a Cage","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 14"},{"id":"lucha:s02e15","company":"lucha","season":2,"episode":15,"year":2016,"date":"2016-05-04","title":"S02E15 · No Mas","show":"Season 2","episodeTitle":"No Mas","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 15"},{"id":"lucha:s02e16","company":"lucha","season":2,"episode":16,"year":2016,"date":"2016-05-11","title":"S02E16 · Graver Consequences","show":"Season 2","episodeTitle":"Graver Consequences","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 16"},{"id":"lucha:s02e17","company":"lucha","season":2,"episode":17,"year":2016,"date":"2016-05-18","title":"S02E17 · Crime & Punishment","show":"Season 2","episodeTitle":"Crime & Punishment","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 17"},{"id":"lucha:s02e18","company":"lucha","season":2,"episode":18,"year":2016,"date":"2016-05-25","title":"S02E18 · Enter the Mundo","show":"Season 2","episodeTitle":"Enter the Mundo","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 18"},{"id":"lucha:s02e19","company":"lucha","season":2,"episode":19,"year":2016,"date":"2016-06-01","title":"S02E19 · Judgement Day","show":"Season 2","episodeTitle":"Judgement Day","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 19"},{"id":"lucha:s02e20","company":"lucha","season":2,"episode":20,"year":2016,"date":"2016-06-08","title":"S02E20 · The Contenders","show":"Season 2","episodeTitle":"The Contenders","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 20"},{"id":"lucha:s02e21","company":"lucha","season":2,"episode":21,"year":2016,"date":"2016-06-15","title":"S02E21 · Six to Survive","show":"Season 2","episodeTitle":"Six to Survive","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 21"},{"id":"lucha:s02e22","company":"lucha","season":2,"episode":22,"year":2016,"date":"2016-06-22","title":"S02E22 · Fame and Fortune","show":"Season 2","episodeTitle":"Fame and Fortune","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 22"},{"id":"lucha:s02e23","company":"lucha","season":2,"episode":23,"year":2016,"date":"2016-06-29","title":"S02E23 · The Phoenix, The Dragon and The Spaceman","show":"Season 2","episodeTitle":"The Phoenix, The Dragon and The Spaceman","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 23"},{"id":"lucha:s02e24","company":"lucha","season":2,"episode":24,"year":2016,"date":"2016-07-06","title":"S02E24 · Ultima Lucha Dos - Part 1","show":"Season 2","episodeTitle":"Ultima Lucha Dos - Part 1","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 24"},{"id":"lucha:s02e25","company":"lucha","season":2,"episode":25,"year":2016,"date":"2016-07-13","title":"S02E25 · Ultima Lucha Dos - Part 2","show":"Season 2","episodeTitle":"Ultima Lucha Dos - Part 2","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 25"},{"id":"lucha:s02e26","company":"lucha","season":2,"episode":26,"year":2016,"date":"2016-07-20","title":"S02E26 · Ultima Lucha Dos - Part 3 Finale","show":"Season 2","episodeTitle":"Ultima Lucha Dos - Part 3 Finale","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 2 · Episódio 26"},{"id":"lucha:s03e01","company":"lucha","season":3,"episode":1,"year":2016,"date":"2016-09-07","title":"S03E01 · Wheel of Misfortune","show":"Season 3","episodeTitle":"Wheel of Misfortune","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 1"},{"id":"lucha:s03e02","company":"lucha","season":3,"episode":2,"year":2016,"date":"2016-09-14","title":"S03E02 · The Amulet","show":"Season 3","episodeTitle":"The Amulet","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 2"},{"id":"lucha:s03e03","company":"lucha","season":3,"episode":3,"year":2016,"date":"2016-09-21","title":"S03E03 · Ultimate Opportunities","show":"Season 3","episodeTitle":"Ultimate Opportunities","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 3"},{"id":"lucha:s03e04","company":"lucha","season":3,"episode":4,"year":2016,"date":"2016-09-28","title":"S03E04 · Brothers in Broken Arms","show":"Season 3","episodeTitle":"Brothers in Broken Arms","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 4"},{"id":"lucha:s03e05","company":"lucha","season":3,"episode":5,"year":2016,"date":"2016-10-05","title":"S03E05 · The Prince and The Monster","show":"Season 3","episodeTitle":"The Prince and The Monster","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 5"},{"id":"lucha:s03e06","company":"lucha","season":3,"episode":6,"year":2016,"date":"2016-10-12","title":"S03E06 · The Open Road to Revenge","show":"Season 3","episodeTitle":"The Open Road to Revenge","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 6"},{"id":"lucha:s03e07","company":"lucha","season":3,"episode":7,"year":2016,"date":"2016-10-19","title":"S03E07 · Payback Time","show":"Season 3","episodeTitle":"Payback Time","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 7"},{"id":"lucha:s03e08","company":"lucha","season":3,"episode":8,"year":2016,"date":"2016-10-26","title":"S03E08 · Gifts of the Gods","show":"Season 3","episodeTitle":"Gifts of the Gods","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 8"},{"id":"lucha:s03e09","company":"lucha","season":3,"episode":9,"year":2016,"date":"2016-11-02","title":"S03E09 · Loser Leaves Lucha","show":"Season 3","episodeTitle":"Loser Leaves Lucha","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 9"},{"id":"lucha:s03e10","company":"lucha","season":3,"episode":10,"year":2016,"date":"2016-11-09","title":"S03E10 · Ready for War","show":"Season 3","episodeTitle":"Ready for War","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 10"},{"id":"lucha:s03e11","company":"lucha","season":3,"episode":11,"year":2016,"date":"2016-11-16","title":"S03E11 · Aztec Warfare III","show":"Season 3","episodeTitle":"Aztec Warfare III","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 11"},{"id":"lucha:s03e12","company":"lucha","season":3,"episode":12,"year":2016,"date":"2016-11-23","title":"S03E12 · Every Woman is Sexy, Every Woman is a Star","show":"Season 3","episodeTitle":"Every Woman is Sexy, Every Woman is a Star","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 12"},{"id":"lucha:s03e13","company":"lucha","season":3,"episode":13,"year":2016,"date":"2016-11-30","title":"S03E13 · Breaker of Bones","show":"Season 3","episodeTitle":"Breaker of Bones","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 13"},{"id":"lucha:s03e14","company":"lucha","season":3,"episode":14,"year":2016,"date":"2016-12-07","title":"S03E14 · The Bulls of Boyle Heights","show":"Season 3","episodeTitle":"The Bulls of Boyle Heights","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 14"},{"id":"lucha:s03e15","company":"lucha","season":3,"episode":15,"year":2016,"date":"2016-12-14","title":"S03E15 · En La Sombras","show":"Season 3","episodeTitle":"En La Sombras","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 15"},{"id":"lucha:s03e16","company":"lucha","season":3,"episode":16,"year":2016,"date":"2016-12-21","title":"S03E16 · The Battle of the Bulls","show":"Season 3","episodeTitle":"The Battle of the Bulls","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 16"},{"id":"lucha:s03e17","company":"lucha","season":3,"episode":17,"year":2016,"date":"2016-12-28","title":"S03E17 · The Gauntlet","show":"Season 3","episodeTitle":"The Gauntlet","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 17"},{"id":"lucha:s03e18","company":"lucha","season":3,"episode":18,"year":2017,"date":"2017-01-04","title":"S03E18 · Evil Rising","show":"Season 3","episodeTitle":"Evil Rising","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 18"},{"id":"lucha:s03e19","company":"lucha","season":3,"episode":19,"year":2017,"date":"2017-01-11","title":"S03E19 · Gods Among Men","show":"Season 3","episodeTitle":"Gods Among Men","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 19"},{"id":"lucha:s03e20","company":"lucha","season":3,"episode":20,"year":2017,"date":"2017-05-31","title":"S03E20 · All Night Long... Again","show":"Season 3","episodeTitle":"All Night Long... Again","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 20"},{"id":"lucha:s03e21","company":"lucha","season":3,"episode":21,"year":2017,"date":"2017-06-07","title":"S03E21 · Sudden Death","show":"Season 3","episodeTitle":"Sudden Death","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 21"},{"id":"lucha:s03e22","company":"lucha","season":3,"episode":22,"year":2017,"date":"2017-06-14","title":"S03E22 · The Cup Begins","show":"Season 3","episodeTitle":"The Cup Begins","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 22"},{"id":"lucha:s03e23","company":"lucha","season":3,"episode":23,"year":2017,"date":"2017-06-21","title":"S03E23 · Family First","show":"Season 3","episodeTitle":"Family First","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 23"},{"id":"lucha:s03e24","company":"lucha","season":3,"episode":24,"year":2017,"date":"2017-06-28","title":"S03E24 · Macho Madness","show":"Season 3","episodeTitle":"Macho Madness","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 24"},{"id":"lucha:s03e25","company":"lucha","season":3,"episode":25,"year":2017,"date":"2017-07-05","title":"S03E25 · Left For Dead","show":"Season 3","episodeTitle":"Left For Dead","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 25"},{"id":"lucha:s03e26","company":"lucha","season":3,"episode":26,"year":2017,"date":"2017-07-12","title":"S03E26 · A Fenix To A Flame","show":"Season 3","episodeTitle":"A Fenix To A Flame","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 26"},{"id":"lucha:s03e27","company":"lucha","season":3,"episode":27,"year":2017,"date":"2017-07-19","title":"S03E27 · Fade To Black","show":"Season 3","episodeTitle":"Fade To Black","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 27"},{"id":"lucha:s03e28","company":"lucha","season":3,"episode":28,"year":2017,"date":"2017-07-26","title":"S03E28 · Booyaka! Booyaka!","show":"Season 3","episodeTitle":"Booyaka! Booyaka!","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 28"},{"id":"lucha:s03e29","company":"lucha","season":3,"episode":29,"year":2017,"date":"2017-08-02","title":"S03E29 · The Hunger Inside","show":"Season 3","episodeTitle":"The Hunger Inside","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 29"},{"id":"lucha:s03e30","company":"lucha","season":3,"episode":30,"year":2017,"date":"2017-08-09","title":"S03E30 · Bloodlines","show":"Season 3","episodeTitle":"Bloodlines","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 30"},{"id":"lucha:s03e31","company":"lucha","season":3,"episode":31,"year":2017,"date":"2017-08-16","title":"S03E31 · The Cup Runneth Over","show":"Season 3","episodeTitle":"The Cup Runneth Over","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 31"},{"id":"lucha:s03e32","company":"lucha","season":3,"episode":32,"year":2017,"date":"2017-08-23","title":"S03E32 · The Cueto Cup","show":"Season 3","episodeTitle":"The Cueto Cup","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 32"},{"id":"lucha:s03e33","company":"lucha","season":3,"episode":33,"year":2017,"date":"2017-08-30","title":"S03E33 · Havoc Running Wild","show":"Season 3","episodeTitle":"Havoc Running Wild","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 33"},{"id":"lucha:s03e34","company":"lucha","season":3,"episode":34,"year":2017,"date":"2017-09-06","title":"S03E34 · Career Opportunities","show":"Season 3","episodeTitle":"Career Opportunities","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 34"},{"id":"lucha:s03e35","company":"lucha","season":3,"episode":35,"year":2017,"date":"2017-09-13","title":"S03E35 · Cien","show":"Season 3","episodeTitle":"Cien","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 35"},{"id":"lucha:s03e36","company":"lucha","season":3,"episode":36,"year":2017,"date":"2017-09-20","title":"S03E36 · The Rise Of The Ring Announcer","show":"Season 3","episodeTitle":"The Rise Of The Ring Announcer","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 36"},{"id":"lucha:s03e37","company":"lucha","season":3,"episode":37,"year":2017,"date":"2017-09-27","title":"S03E37 · Ultima Lucha Tres Part 1","show":"Season 3","episodeTitle":"Ultima Lucha Tres Part 1","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 37"},{"id":"lucha:s03e38","company":"lucha","season":3,"episode":38,"year":2017,"date":"2017-10-04","title":"S03E38 · Ultima Lucha Tres Part 2","show":"Season 3","episodeTitle":"Ultima Lucha Tres Part 2","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 38"},{"id":"lucha:s03e39","company":"lucha","season":3,"episode":39,"year":2017,"date":"2017-10-11","title":"S03E39 · Ultima Lucha Tres Part 3","show":"Season 3","episodeTitle":"Ultima Lucha Tres Part 3","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 39"},{"id":"lucha:s03e40","company":"lucha","season":3,"episode":40,"year":2017,"date":"2017-10-18","title":"S03E40 · Ultima Lucha Tres Part 4","show":"Season 3","episodeTitle":"Ultima Lucha Tres Part 4","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 3 · Episódio 40"},{"id":"lucha:s04e01","company":"lucha","season":4,"episode":1,"year":2018,"date":"2018-06-13","title":"S04E01 · El Jefe","show":"Season 4","episodeTitle":"El Jefe","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 1"},{"id":"lucha:s04e02","company":"lucha","season":4,"episode":2,"year":2018,"date":"2018-06-20","title":"S04E02 · Darkness and the Monster","show":"Season 4","episodeTitle":"Darkness and the Monster","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 2"},{"id":"lucha:s04e03","company":"lucha","season":4,"episode":3,"year":2018,"date":"2018-06-27","title":"S04E03 · Rest in Pieces","show":"Season 4","episodeTitle":"Rest in Pieces","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 3"},{"id":"lucha:s04e04","company":"lucha","season":4,"episode":4,"year":2018,"date":"2018-07-04","title":"S04E04 · Pain, Love and Sacrifice to the Gods","show":"Season 4","episodeTitle":"Pain, Love and Sacrifice to the Gods","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 4"},{"id":"lucha:s04e05","company":"lucha","season":4,"episode":5,"year":2018,"date":"2018-07-11","title":"S04E05 · Sacrificio","show":"Season 4","episodeTitle":"Sacrificio","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 5"},{"id":"lucha:s04e06","company":"lucha","season":4,"episode":6,"year":2018,"date":"2018-07-18","title":"S04E06 · Break the Machine","show":"Season 4","episodeTitle":"Break the Machine","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 6"},{"id":"lucha:s04e07","company":"lucha","season":4,"episode":7,"year":2018,"date":"2018-07-25","title":"S04E07 · The Gift That Keeps on Giving","show":"Season 4","episodeTitle":"The Gift That Keeps on Giving","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 7"},{"id":"lucha:s04e08","company":"lucha","season":4,"episode":8,"year":2018,"date":"2018-08-01","title":"S04E08 · The Ranks of the Reptiles","show":"Season 4","episodeTitle":"The Ranks of the Reptiles","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 8"},{"id":"lucha:s04e09","company":"lucha","season":4,"episode":9,"year":2018,"date":"2018-08-08","title":"S04E09 · A Match Made in Heaven","show":"Season 4","episodeTitle":"A Match Made in Heaven","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 9"},{"id":"lucha:s04e10","company":"lucha","season":4,"episode":10,"year":2018,"date":"2018-08-15","title":"S04E10 · A Snake Scorned","show":"Season 4","episodeTitle":"A Snake Scorned","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 10"},{"id":"lucha:s04e11","company":"lucha","season":4,"episode":11,"year":2018,"date":"2018-08-22","title":"S04E11 · Last Man or Machine Standing","show":"Season 4","episodeTitle":"Last Man or Machine Standing","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 11"},{"id":"lucha:s04e12","company":"lucha","season":4,"episode":12,"year":2018,"date":"2018-08-29","title":"S04E12 · Til Death Do Us Part","show":"Season 4","episodeTitle":"Til Death Do Us Part","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 12"},{"id":"lucha:s04e13","company":"lucha","season":4,"episode":13,"year":2018,"date":"2018-09-05","title":"S04E13 · The Circle Of Life","show":"Season 4","episodeTitle":"The Circle Of Life","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 13"},{"id":"lucha:s04e14","company":"lucha","season":4,"episode":14,"year":2018,"date":"2018-09-12","title":"S04E14 · Pet Cemetary","show":"Season 4","episodeTitle":"Pet Cemetary","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 14"},{"id":"lucha:s04e15","company":"lucha","season":4,"episode":15,"year":2018,"date":"2018-09-19","title":"S04E15 · The Hunted","show":"Season 4","episodeTitle":"The Hunted","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 15"},{"id":"lucha:s04e16","company":"lucha","season":4,"episode":16,"year":2018,"date":"2018-09-26","title":"S04E16 · Kill Mill","show":"Season 4","episodeTitle":"Kill Mill","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 16"},{"id":"lucha:s04e17","company":"lucha","season":4,"episode":17,"year":2018,"date":"2018-10-03","title":"S04E17 · The Moth And The Butterfly","show":"Season 4","episodeTitle":"The Moth And The Butterfly","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 17"},{"id":"lucha:s04e18","company":"lucha","season":4,"episode":18,"year":2018,"date":"2018-10-10","title":"S04E18 · Spiders And Skeletons","show":"Season 4","episodeTitle":"Spiders And Skeletons","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 18"},{"id":"lucha:s04e19","company":"lucha","season":4,"episode":19,"year":2018,"date":"2018-10-17","title":"S04E19 · Savagery","show":"Season 4","episodeTitle":"Savagery","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 19"},{"id":"lucha:s04e20","company":"lucha","season":4,"episode":20,"year":2018,"date":"2018-10-24","title":"S04E20 · Seven to Survive","show":"Season 4","episodeTitle":"Seven to Survive","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 20"},{"id":"lucha:s04e21","company":"lucha","season":4,"episode":21,"year":2018,"date":"2018-10-31","title":"S04E21 · Ultima Lucha Cuatro - Part 1","show":"Season 4","episodeTitle":"Ultima Lucha Cuatro - Part 1","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 21"},{"id":"lucha:s04e22","company":"lucha","season":4,"episode":22,"year":2018,"date":"2018-11-07","title":"S04E22 · Ultima Lucha Cuatro - Part 2","show":"Season 4","episodeTitle":"Ultima Lucha Cuatro - Part 2","sources":[],"scheduled":false,"description":"Lucha Underground · Temporada 4 · Episódio 22"}];
/* fetchCompany → catalogue.js */
/* showBucket → catalogue.js */
var pfShowCache=new WeakMap();
/* pfShowBucketRaw → catalogue.js */
/* updateShowFilter → catalogue.js */
// Filtro visual por categoria e membro; nunca modifica o catálogo.
var jlVideoPrefs=Object.create(null),jlVideoHidden=0;
/* jlVideoKey → catalogue.js */
/* jlVideoOnly → catalogue.js */
/* jlHasVideo → catalogue.js */
/* jlSyncVideoOnly → catalogue.js */
/* jlToggleVideoOnly → catalogue.js */
/* pick → catalogue.js */
/* chronology → catalogue.js */
/* apply → catalogue.js */
/* sourceName → catalogue.js */
/* eventImage → catalogue.js */
/* cardDateBR → catalogue.js */
/* render → catalogue.js */
/* reportedBroken → player.js */
/* updateSourceDebug → player.js */
/* loadBrokenSources → player.js */
/* okruVideoId → player.js */
/* sourceUrl → player.js */
/* Nunca usar o ID numérico do bilibili.tv no player.bilibili.com (IDs BV/av distintos). */
/* bilibiliEmbedUrl → player.js */
/* bilibiliNotice → player.js */
/* archiveId → player.js */
/* archivedetail → player.js */
/* playDirect → player.js */
/* playEmbed → player.js */
/* changeSource → player.js */

/* queueIndex → player.js */
/* updateEpisodeNav → player.js */
/* switchEvent → player.js */
/* onVideoEnded → player.js */

/* Editor manual dos eventos: não reaproveita o botão de aprovação de candidatos. */
/* Hotfix: aprovacoes na Oracle devem aparecer no player, mesmo antes do sync GitHub. */
/* approvedSourcesByEvent → editor-audit.js */
/* editorBaseForEvent → editor-audit.js */
/* editSourceKey → editor-audit.js */
/* editSourceUrl → editor-audit.js */
/* editKeyForUrl → editor-audit.js */
/* applyEventEditRow → editor-audit.js */
/* loadEventEdits → editor-audit.js */
var eventEditor=null;
/* archiveDownloadFromDetails → editor-audit.js */
/* archiveQueryApi → editor-audit.js */
/* editArchivePicker → editor-audit.js */
/* editShowSourceRow → editor-audit.js */
/* editRefreshPreview → editor-audit.js */
/* openEventEditor → editor-audit.js */
/* initEventEditor → editor-audit.js */

/* open → player.js */
/* close → player.js */

/* vlc → player.js */
/* isTyping → player.js */
/* spatial → player.js */
let jl162CreateMissing=null,jl162CreateBack=false;
/* initPpvAudit → admin-panels.js */


/* Auditoria de vinculos: fontes do editor + aprovacoes da Oracle; candidatos separados. */
/* initRecentLinksAudit → admin-panels.js */

const rc82CompanyLogos={"ecw":"https://images.seeklogo.com/logo-png/4/1/ecw-logo-png_seeklogo-45639.png","wwe": "https://upload.wikimedia.org/wikipedia/commons/9/9c/WWE_Official_Logo.svg", "wcw": "https://upload.wikimedia.org/wikipedia/commons/3/3a/WCW_%281988-1999%29_Logo.svg", "tna": "https://upload.wikimedia.org/wikipedia/commons/4/4a/TNA_Wrestling_%282024%29_Logo.svg", "roh": "https://upload.wikimedia.org/wikipedia/commons/3/3e/Ring_of_Honor_logo_2022_-_transparent_all_black_lettering.png", "nxt": "https://upload.wikimedia.org/wikipedia/commons/e/ec/WWE_NXT_2024_Logo.svg", "aew": "https://upload.wikimedia.org/wikipedia/commons/c/c7/AEW_Logo_%28simplified%29.svg", "stardom": "./assets/stardom-logo.svg"};
const rc82LogoArticles={ecw:['Extreme Championship Wrestling',/^(?:file:)?(?:ecw|extreme championship wrestling)[ _-].*logo|^file:ecwlogo/i],njpw:['New Japan Pro-Wrestling',/^file:(?:njpw|new japan pro[ -]wrestling).*logo/i],lucha:['Lucha Underground',/^file:lucha[ _-]?underground.*logo/i]};
const rc82LogoPending=new Map();
function rc82LogoUrl(code){
 if(rc82CompanyLogos[code])return Promise.resolve(rc82CompanyLogos[code]);
 if(rc82LogoPending.has(code))return rc82LogoPending.get(code);
 const spec=rc82LogoArticles[code];if(!spec)return Promise.resolve('');
 const task=(async()=>{try{
  let u=new URL('https://en.wikipedia.org/w/api.php');u.search=new URLSearchParams({action:'query',titles:spec[0],prop:'images',imlimit:'100',format:'json',formatversion:'2',origin:'*'});
  let d=await fetch(u).then(r=>{if(!r.ok)throw Error('logo');return r.json()});let hits=(d.query?.pages?.[0]?.images||[]).filter(x=>spec[1].test(x.title)&&/\.(?:svg|png|webp)$/i.test(x.title)&&!/anniversary|  |event|championship belt/i.test(x.title));hits.sort((a,b)=>Number(/\.svg$/i.test(b.title))-Number(/\.svg$/i.test(a.title)));if(!hits.length)return '';
  u.search=new URLSearchParams({action:'query',titles:hits[0].title,prop:'imageinfo',iiprop:'url',iiurlwidth:'160',format:'json',formatversion:'2',origin:'*'});
  d=await fetch(u).then(r=>{if(!r.ok)throw Error('logo');return r.json()});const img=d.query?.pages?.[0]?.imageinfo?.[0];const url=img?.thumburl||img?.url;
  return url&&new URL(url).hostname==='upload.wikimedia.org'?url:'';
 }catch{return ''}})();
 rc82LogoPending.set(code,task);return task;
}
async function rc82CompanyLogo(code,button){
 const label=names[code]||String(code).toUpperCase();
 const fallback=()=>button.replaceChildren(document.createTextNode(label));
 button.setAttribute('aria-label',label);button.title=label;
 const url=await rc82LogoUrl(code);if(!url){fallback();return;}
 const logo=el('img','j20-company-logo');logo.src=url;logo.alt=label;logo.decoding='async';logo.referrerPolicy='no-referrer';logo.onerror=fallback;button.replaceChildren(logo);
}
function init(){var all=el('button','choice','TODAS');all.dataset.company='all';all.type='button';all.setAttribute('aria-pressed','false');all.addEventListener('click',function(){pfChooseLibrary('all')});$companies.append(all);[...mainCodes,'other'].forEach(function(c){var b=el('button','choice',names[c]);b.dataset.company=c;b.type='button';if(c!=='other')rc82CompanyLogo(c,b);b.setAttribute('aria-pressed','false');b.addEventListener('click',function(){pfChooseLibrary(c)});$companies.append(b)});var timer;$('search').addEventListener('input',function(){clearTimeout(timer);timer=setTimeout(apply,180)});$('year').addEventListener('change',function(){apply()});$('order').addEventListener('change',function(){jojoPrefs.recent=$('order').value==='new';jojoSavePrefs();apply()});$('showFilter').addEventListener('change',apply);$('ppvOnly').addEventListener('change',apply);$('jlContentType')?.addEventListener('change',apply);$('jlHomeContentType')?.addEventListener('change',stRenderHome);$('jlVideoOnly').addEventListener('click',jlToggleVideoOnly);$('more').addEventListener('click',function(){stPage++;render()});$('close').addEventListener('click',close);/* RC11: close player with X or Escape, not backdrop */$('video').addEventListener('error',function(){if(state.current&&state.source)txt($('videoInfo'),'O MP4 não abriu no player HTML da TV. Tente Player do Archive ou Abrir fonte.')});$('video').addEventListener('ended',onVideoEnded);$('video').addEventListener('loadedmetadata',function(){var sec=state.resumeSeconds; if(!sec||state.source&&state.source.type!=='archive')return;var max=Number.isFinite(this.duration)&&this.duration>0?Math.max(0,this.duration-5):sec;try{this.currentTime=Math.min(sec,max);txt($('videoInfo'),'Retomando em '+formatSeconds(this.currentTime)+'…')}catch(e){}state.resumeSeconds=0});$('video').addEventListener('timeupdate',function(){if(Date.now()-state.lastWatchSave>4000)saveWatch()});$('video').addEventListener('pause',function(){if(state.current&&state.source&&state.source.type==='archive'&&this.currentTime>1)saveWatch()});window.addEventListener('pagehide',function(){if(state.current&&state.source)saveWatch()});$('sourceChoice').addEventListener('change',function(){if(state.current&&state.source)saveWatch();changeSource(this.value)});$('playDirect').addEventListener('click',playDirect);$('playEmbed').addEventListener('click',playEmbed);$('vlcBtn').addEventListener('click',vlc);$('debugSource').addEventListener('click',function(){updateSourceDebug();$('sourceDebug').open=!$('sourceDebug').open});loadBrokenSources();$('findOtherSource').addEventListener('click',function(){if(state.current)jcReportSource(state.current)});$('prevEvent').addEventListener('click',function(){switchEvent(-1)});$('nextEvent').addEventListener('click',function(){switchEvent(1)});try{state.autoNext=localStorage.getItem(jojoPrivateKey('wc_autoplay'))!=='false'}catch(e){}$('autoplayNext').checked=state.autoNext;$('autoplayNext').addEventListener('change',function(){state.autoNext=!!this.checked;try{localStorage.setItem(jojoPrivateKey('wc_autoplay'),String(state.autoNext))}catch(e){}});$('lock').addEventListener('click',lock);$('continueClear').addEventListener('click',function(){if(confirm('Limpar o histórico de Continue assistindo somente deste navegador?'))storeWatch([])});renderContinue();document.addEventListener('keydown',function(e){if(e.key==='Escape'&&document.querySelector('dialog[open]'))return;if(e.key==='Escape'||e.key==='Backspace'&&$('shade').classList.contains('show')&&!isTyping(document.activeElement)){if($('shade').classList.contains('show')){close();e.preventDefault();return}}spatial(e)});var initial='wwe';try{var saved=localStorage.getItem(jojoPrivateKey('wc_company'));if(['all'].concat(codes).indexOf(saved)>=0)initial=saved}catch(e){}pfBootReady=Promise.all([fetchUpdates(),loadEventEdits(),jojoLoadMirrors(),pfLoadHomeIndex().catch(()=>null)]).then(()=>{jojoSeedAgenda();$('order').value=jojoPrefs.recent?'new':'old'});pfBootReady.then(()=>{if(stView==='home')pfHome()});jojoInitExtras();loadTrustedSites();initEventEditor();pfAdminClickGuard()}
// JOJO 2026-11-28: viewer preferences, separate live surface and provisional agenda.
var jojoShows=['RAW','SmackDown','NXT','Main Event','Dynamite','Collision','HonorClub / ROH TV','Impact','Xplosion','PPVs / PLEs'];
var jojoPrefs={companies:[],shows:[],priority:true,recent:true,saved:false};
try{var pref=JSON.parse(localStorage.getItem(jojoPrivateKey('jojo_viewer_prefs_v1'))||'null');if(pref){jojoPrefs={companies:(Array.isArray(pref.companies)?pref.companies:[]).filter(x=>codes.includes(x)),shows:(Array.isArray(pref.shows)?pref.shows:[]).filter(x=>jojoShows.includes(x)),priority:pref.priority!==false,recent:pref.recent!==false,saved:pref.saved===true}}}catch(e){}
function jojoHasSavedCompany(){try{return !!localStorage.getItem(jojoPrivateKey('wc_company'))}catch(e){return false}}
function jojoFavoriteIndexSignature(rows){let hash=2166136261,count=0;for(const row of (Array.isArray(rows)?rows:[])){const key=String(row.id||[row.date,row.show,row.title].join('|'));count++;for(let i=0;i<key.length;i++)hash=Math.imul(hash^key.charCodeAt(i),16777619)}return count+':'+(hash>>>0).toString(16)}
function jojoUpdateFavoriteCompanyBadges(index,clearCode=''){
 if(!index||typeof index!=='object')return;
 const key=jojoPrivateKey('jojo_fav_company_seen_v1');let seen={};try{seen=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch(e){}
 let changed=false;
 for(const code of codes){const rows=index[code];if(!Array.isArray(rows))continue;const signature=jojoFavoriteIndexSignature(rows),button=$companies.querySelector(`[data-company="${code}"]`),favorite=jojoPrefs.companies.includes(code);
  if(!seen[code]){seen[code]=signature;changed=true;}
  else if(clearCode===code){if(seen[code]!==signature){seen[code]=signature;changed=true;}}
  const isNew=favorite&&seen[code]!==signature;
  if(button){button.classList.toggle('jojo-favorite-new',isNew);if(isNew)button.title=(names[code]||code.toUpperCase())+' · há conteúdo novo desde a última visita';else button.title=names[code]||code.toUpperCase();}
 }
 if(changed){try{localStorage.setItem(key,JSON.stringify(seen))}catch(e){}}
}
function jojoSavePrefs(){try{localStorage.setItem(jojoPrivateKey('jojo_viewer_prefs_v1'),JSON.stringify(jojoPrefs))}catch(e){}window.__jojoPublishFavoriteCompanies?.();if(pfHomeIndex)jojoUpdateFavoriteCompanyBadges(pfHomeIndex)}
function jojoFavoriteRank(r){return Number(jojoPrefs.companies.includes(r._company||r.company))+2*Number(jojoPrefs.shows.includes(showBucket(r)))}
function jojoOpenPrefs(){function fill(id,items,selected,label){var node=$(id);node.replaceChildren();items.forEach(function(v){var l=el('label'),input=el('input');input.type='checkbox';input.value=v;input.checked=selected.includes(v);l.append(input,document.createTextNode(label(v)));node.append(l)})}fill('jojoPrefCompanies',codes,jojoPrefs.companies,v=>names[v]);fill('jojoPrefShows',jojoShows,jojoPrefs.shows,v=>v);$('jojoPrefPriority').checked=jojoPrefs.priority;$('jojoPrefRecent').checked=jojoPrefs.recent;$('jojoPrefs').showModal()}
/* jojoSeedAgenda → catalogue.js */
/* jojoLoadMirrors → catalogue.js */
var jojoLiveConfig=null,jojoLiveSelected=null,jojoLiveEpoch=0,jojoAgendaTimer=null,jojoChatTimer=null,jojoChatToken='',jojoChatApi='',jojoChatPending=null,jojoChatEpoch=0;
var jojoLiveRemote=null,jojoLiveCategory='',jojoLiveReq=0;
/* jojoLiveDateTime → live.js */
/* jojoLiveFetch → live.js */
/* jojoLiveCatalog → live.js */
/* jojoRenderNV → live.js */
/* jojoLiveAct → live.js */
/* jojoLiveInit → live.js */

/* jojoLiveDate → live.js */
/* jojoLiveAgenda → live.js */
/* jojoClearLive → live.js */
/* jojoLiveSwitch → live.js */
/* jojoRefreshAgenda → live.js */
/* jojoDrawLive → live.js */
var jlPlayerCurrent=null,jlPlayerHls=null,jlPlayerEpoch=0,jlHlsPromise=null,jlPlayerChoice='';
var jlV5Auto=true,jlV5ManualEvent=false,jlV5Failures=new Map(),jlV5Retry=null,jlV5Watch=null,jlV5LoadTimer=null,jlV5Attempt=0,jlV5SelectedKey='',jlV5WikiCache=new Map(),jlV5LogoCache=new Map(),jlV5ModalToken=0;
var jlV5LogoPages={raw:'WWE Raw',smackdown:'WWE SmackDown',nxt:'WWE NXT',dynamite:'AEW Dynamite',collision:'AEW Collision',impact:'TNA Impact!',honorclub:'Ring of Honor Wrestling',xplosion:'TNA Xplosion',mainevent:'WWE Main Event'};
/* jlV5Selected → live.js */
/* jlV5Norm → live.js */
/* jlV5Show → live.js */
/* jlV5Matching → live.js */
/* jlV5Available → live.js */
/* jlV5Current → live.js */
/* jlV5Candidates → live.js */
/* jlV5Reset → live.js */
/* jlV5Choose → live.js */
/* jlV5AutoNext → live.js */
/* jlV5Failure → live.js */
/* jlV5AutoPlay → live.js */
/* jlV5WatchVideo → live.js */
/* jlV5Wiki → live.js */
/* jlV5Logo → live.js */
/* jlV5WikiEvent → live.js */
/* jlRollbackManual → live.js */
/* jlRollbackSelect → live.js */

/* jlPlayerStop → live.js */
/* JOJO SMART LINKS 1.7.2 — explicit public formats, no scraping or access bypass. */
/* jlSmartResolve → live.js */
/* jlSmartBind → live.js */

/* jlPlayerURL → live.js */
/* jlHlsLoad → live.js */
/* jlPlayerStart → live.js */
/* jojoRenderChannel → live.js */

/* jojoGetChatApi → account.js */
/* jojoChatDraw → live.js */
/* jojoChatRequest → live.js */
function jojoUploadThumb(){var input=$('jojoThumbFile'),file=input.files[0],button=$('jojoThumbUpload'),feedback=$('eventEditFeedback'),ctx=eventEditor;if(!ctx||!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2*1024*1024){txt(feedback,'Escolha JPG, PNG ou WebP de até 2 MB.');return}if(!$('eventEditRights').checked){txt(feedback,'Confirme a autorização para publicar a imagem e as fontes.');return}if(!state.eventEditApi){txt(feedback,'API Oracle indisponível.');return}var key=$('eventEditKey').value||jojoPromptMaster('Master Key para hospedar a imagem');if(!key)return;button.disabled=true;var reader=new FileReader();reader.onerror=()=>{button.disabled=false;txt(feedback,'Falha ao ler imagem.')};reader.onload=function(){fetch(state.eventEditApi+'/api/jojo-monitor/thumbnails/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:key,rightsConfirmed:true,image:String(reader.result).split(',')[1]})}).then(async r=>{var d=await r.json();if(!r.ok)throw Error(d.message||'Falha de upload');if(eventEditor!==ctx)return;$('eventEditPoster').value=d.url;editRefreshPreview();txt(feedback,'Imagem hospedada. Clique em Salvar alterações para aplicar ao evento.')}).catch(e=>txt(feedback,e.message)).finally(()=>{button.disabled=false})};reader.readAsDataURL(file)}
function jojoInitExtras(){jojoLiveInit();$('jojoLibraryTab').onclick=()=>stNavigate('library');$('jojoLiveTab').onclick=()=>jojoLiveSwitch(true);$('jojoLiveChannel').onchange=()=>{jlRollbackManual();jlPlayerChoice=$('jojoLiveChannel').value;jlPlayerStop();jojoRenderChannel()};$('jojoPrefsOpen').onclick=jojoOpenPrefs;$('jojoPrefSkip').onclick=function(){jojoPrefs.saved=true;jojoSavePrefs();$('jojoPrefs').close()};$('jojoPrefsForm').onsubmit=function(e){e.preventDefault();var read=id=>Array.from($(id).querySelectorAll('input:checked')).map(x=>x.value);jojoPrefs={companies:read('jojoPrefCompanies'),shows:read('jojoPrefShows'),priority:$('jojoPrefPriority').checked,recent:$('jojoPrefRecent').checked,saved:true};jojoSavePrefs();$('order').value=jojoPrefs.recent?'new':'old';$('jojoPrefs').close();if(stView==='home'){pfHome()}else if(jojoPrefs.companies.length)pick(jojoPrefs.companies.length===1?jojoPrefs.companies[0]:'all');else apply()};$('jojoThumbUpload').onclick=jojoUploadThumb;$('eventEditDialog').addEventListener('close',()=>{$('jojoThumbFile').value=''});}

var jojoMemberSession=null,jojoMember=null,jojoAccountBase='',jojoAccountTimer=null;
var jojoSessionKey='jojo_member_session_v2';
/* jojoPrivateKey → account.js */
/* jojoIsAdmin → account.js */
/* jojoAccount → account.js */
/* jojoSetMember → account.js */
/* jojoLoadMemberPrefs → account.js */
/* jojoLocalLogout → account.js */
/* jojoCheckMember → account.js */
/* jojoStartAccount → account.js */
/* jojoLogout → account.js */
var jojoAvatarDraft='',jojoAvatarGeneration=0;
/* jojoAvatarImage → account.js */
/* jojoChatText → account.js */
/* jojoPreviewAvatar → account.js */
/* jojoShowProfile → account.js */
/* jojoResizeAvatar → account.js */

/* jojoMemberLine → account.js */
/* jojoRefreshMembers → account.js */
/* jojoManage → account.js */
/* jojoInitMembers → account.js */

// Stitch integration: view routing and pagination; the existing Oracle contracts remain unchanged.
var stView='home',stPage=1,stHero=null,stTrustedItems=[],stRailPages={},stLastRows=null,stAllRows=[];
/* stSetNav → home.js */
/* stNavigate → home.js */
/* stRenderPager → home.js */
var pfListCache={key:'',raw:null,rows:[]};
/* stWatchList → home.js */
/* stSaved → home.js */
/* stToggleSave → home.js */
/* stSaveLabels → home.js */
/* stOpenRow → home.js */
/* stTile → home.js */
/* stRenderList → home.js */
/* stRail → home.js */
/* jojo12PendingRows → home.js */
/* stRenderHome → home.js */
/* stRenderTrusted → home.js */
/* stPlayerTrusted → home.js */
/* stPlayerUpdate → player.js */
/* stAdminStats → home.js */
/* stRefreshViews → home.js */
// 1.7.9: read-only duplicate audit; compare provider video identity, not display name.
/* jl179SourceKeys → editor-audit.js */
/* jl179EventIdentity → editor-audit.js */
/* jl179Duplicates → editor-audit.js */
let jl179AuditGroups=[],jl179AuditLimit=25,jl179AuditBusy=false,jl179AuditSession=null;
let jl182AuditDecisions=new Map(),jl182AuditFresh=false,jl182AuditPrevious=new Map();
/* jl182AuditData → editor-audit.js */
/* jl182AuditSig → editor-audit.js */
/* jl182AuditSave → editor-audit.js */
/* jl182VerifyResolved → editor-audit.js */
/* jl179DrawAudit → editor-audit.js */
/* jl182AuditCatalogue → editor-audit.js */
/* jl179ScanAudit → editor-audit.js */
/* jl179Init → editor-audit.js */

var spoilerGuardInstalled=false;
function stInit(){if(!spoilerGuardInstalled){installSpoilerGuard(()=>jojoIsAdmin());spoilerGuardInstalled=true;}$('jojoRefresh1940').onclick=refresh1940;jcInit();installCompleteness(__jojoRuntime);installPartial(__jojoRuntime);installGarimpo(__jojoRuntime);jl17Init();st11Init();jlRollbackInit();$('stHeroImg').addEventListener('jojo-poster-state',()=>{$('stHeroImg').style.opacity=$('stHeroImg').dataset.jojoFallback==='1'?'0':'.88'});$('stHomeTab').onclick=()=>stNavigate('home');$('stOpenLibrary').onclick=()=>stNavigate('library');$('stListTab').onclick=()=>stNavigate('list');$('stTrustedTab').onclick=$('stFooterTrusted').onclick=()=>stNavigate('trusted');$('stAdminTab').onclick=()=>stNavigate('admin');$('stProfilePrefs').onclick=()=>{jojoOpenPrefs()};$('stHeroPlay').onclick=()=>stOpenRow(stHero);$('stHeroSave').onclick=()=>stToggleSave(stHero);$('stPlayerSave').onclick=()=>stToggleSave(state.current);$('stGlobalSearch').addEventListener('keydown',e=>{if(e.key==='Enter'){let value=e.currentTarget.value;stNavigate('library',true);let ready=!pfPreview&&state.company==='all'&&state.rows.length?Promise.resolve():pick('all',false);ready.then(()=>{if(stView==='library'){$('search').value=value;apply()}})}});$('stChatToggle').onclick=()=>{let x=document.querySelector('.jojoLiveChat');x.hidden=!x.hidden;document.querySelector('.jojoLiveGrid').classList.toggle('st-chat-closed',x.hidden);txt($('stChatToggle'),x.hidden?'Abrir chat':'Recolher chat')};document.querySelectorAll('[data-st-admin]').forEach(b=>b.onclick=()=>{if(!jojoIsAdmin())return;let v=b.dataset.stAdmin;if(v==='live'){stNavigate('live');jl17OpenAdmin();return}let id=v==='sources'?'monitorFold':v==='trusted'?'stTrustedPage':v==='recent'?'recentLinksFold':'stAdminOverview';if(v==='trusted')loadTrustedSites();let x=$(id);if(v==='sources'){$('monitorFold').open=true;}if(x.tagName==='DETAILS')x.open=true;x.scrollIntoView({behavior:'smooth',block:'start'})});$('video').addEventListener('error',()=>{if(state.current){$('stPlayerTrusted').hidden=false;stPlayerTrusted()}});let obs=new MutationObserver(()=>{if(stView==='admin')stAdminStats()});obs.observe($('monitorMeta'),{childList:true,subtree:true,characterData:true});stSetNav('home');install20(__jojoRuntime);}
/* stCoverQuery → editor-audit.js */
/* stCoverLinks → editor-audit.js */
/* stSearchCommons → editor-audit.js */

/* stSearchOpenverse → editor-audit.js */
/* stSearchImages → editor-audit.js */


/* jl13Company → live.js */
/* jl13Show → live.js */
/* jl13Norm → live.js */
/* jl13Pool → live.js */
/* jl13Match → live.js */
/* st11AgendaRows → live.js */
/* st11Poster → live.js */
/* st11Countdown → live.js */
/* jl13Time → live.js */
/* jl13OpenEvent → live.js */
/* st11DrawAgenda → live.js */

/* jlRollbackCard → live.js */
/* jlRollbackArt → live.js */
// Match headers include asterisks, citations and plural Stipulations. Never show results columns.
/* jlRollbackRead → live.js */
/* jlRollbackHeader → live.js */
/* jlRollbackExtract → live.js */
const jlRollbackKnown={date:'2026-11-28',title:'Survivor Series: WarGames (2026)',url:'https://en.wikipedia.org/wiki/Survivor_Series:_WarGames_(2026)',official:'https://www.wwe.com/shows/survivor-series-wargames/2026',rows:[{match:'The Bloodline (Roman Reigns, Jimmy Uso, Jey Uso, Solo Sikoa e Jacob Fatu) vs. The 946 (Royce Keys, Bronco Nima, Lucien Price, Carmelo Hayes e Cruz Montana)',kind:'WarGames masculino'},{match:'Charlotte Flair, Stephanie Vaquer, Alexa Bliss, Tatum Paxley e Bayley vs. Fatal Influence (Jacy Jayne, Fallon Henley e Lainey Reid), Jade Cargill e Michin',kind:'WarGames feminino'},{match:'Team USA (Cody Rhodes, CM Punk, Seth Rollins, Je’Von Evans e LA Knight) vs. Team Mexico (Rey Mysterio, Penta, Rey Fénix, Dragon Lee e El Grande Americano)',kind:'Survivor Series · eliminação 5 contra 5'},{match:'Liv Morgan vs. Becky Lynch',kind:'Women’s World Championship'}]};
/* jlRollbackKnownEvent → live.js */
/* jlRollbackMatchRows → live.js */
/* jlRollbackFicha → live.js */
let jlRollbackHomeBusy=false,jlRollbackHomeStamp='',jlRollbackHomeToken='';
/* jlRollbackHome → live.js */
/* jlRollbackHomePoll → live.js */
/* jlRollbackInit → live.js */

/* jl13ReportData → editor-audit.js */
/* jl13ReportMatch → editor-audit.js */
// 1.6.4: share the existing monitor review queue with historical and recent audits.
/* jl164Url → editor-audit.js */
/* jl164Date → editor-audit.js */
/* jl164Title → editor-audit.js */
/* jl164Match → editor-audit.js */
let jl164ReportJob=null;
/* jl164Shared → editor-audit.js */
/* jl164Actions → editor-audit.js */
/* jl13RenderReport → editor-audit.js */
let jl14NVBusy=false;
/* jl14NVRefresh → editor-audit.js */

let jl15Report=null,jl15Limit=30,jl15Busy=false;
/* jl15Draw → editor-audit.js */
/* jl15Refresh → editor-audit.js */
/* jl15Init → editor-audit.js */

/* jl13Init → editor-audit.js */
/* st11Fmt → player.js */
/* st11SyncControls → player.js */
/* st11PlayerChips → player.js */
/* st11Init → player.js */


/* jl16DrawCoverage → editor-audit.js */
// 1.6.2: manual linking, no candidate stream extraction or automatic publishing.
/* jl162LinkButton → editor-audit.js */
/* jl162RefreshAudit → editor-audit.js */
/* jl162OpenLink → editor-audit.js */
/* jl162Rows → catalogue.js */
/* jl162LuchaLink → editor-audit.js */
/* jl162NJPWLink → editor-audit.js */
let jl16Busy=false;
const jl161Sources={'okru-lucha-channel':['OK.ru · canal dedicado','https://ok.ru/video/c61064198'],'okru-wrestling-home':['OK.ru · Wrestling Home','https://ok.ru/group/70000045091310/video/all'],'bilibili-lucha-profile':['Bilibili · perfil Lucha','https://www.bilibili.tv/en/space/1260261477']};
/* jl161Effective → editor-audit.js */
/* jl163CandidateUrl → editor-audit.js */
/* jl161SourceLink → editor-audit.js */
/* jl161DrawSources → editor-audit.js */
/* jl16Refresh → editor-audit.js */
/* jl16Init → editor-audit.js */


// JOJO 1.7 — account-local viewing telemetry, clean Home and actual live actions.

// 1.7.1 — event-scoped live sources, persisted by the existing Oracle API.
var jl171Editing=null,jl171Saving=false,jl174EditingSource=null;
/* jl171Tag → live.js */
/* jl171IsScoped → live.js */
/* jl171Matches → live.js */
/* jl171Sources → live.js */
/* jl171CurrentSources → live.js */
/* jl171SourceTitle → live.js */
/* jl171Open → live.js */
/* jl171RefreshEditor → live.js */
/* jl171Init → live.js */

var jl17AdminTab='windows',jl17SettingsDirty=false,jl17ProfileTab='list',jl17Ops=[],jl17WatchSample=null,jl17WatchCache=null,jl17WatchKey='';
/* jl17DedupUpcoming → live.js */
/* jl17UpcomingArt → live.js */
/* jl17LogoArt → live.js */
/* jl17ServerButtons → live.js */
/* jl17AdminTabs → live.js */
/* jl17OpenAdmin → live.js */
/* jl17LogAction → live.js */
/* jl17DrawLog → live.js */
/* jl17WatchData → account.js */
/* jl17Persist → account.js */
/* jl17Measure → account.js */
/* jl17Duration → account.js */
/* jl17ProfileDraw → account.js */
/* jl17Init → live.js */


// 1.7.3 — visual live hub and non-destructive event source history.
var jl172Snapshot=null,jl172SidebarKey='';
/* jl172Update → live.js */
/* jl172DrawInfo → live.js */
setInterval(()=>{if(!$('jojoLivePanel').hidden&&!document.hidden)jl172DrawInfo(jlV5Selected())},1000);


// 1.7.4 — reuse explicit authorized source records, never discover or extract streams.
/* jl174RefreshReuse → live.js */
/* jl174EditGeneral → live.js */
/* jl174CancelGeneral → live.js */
/* jl174Init → live.js */
var jl174Agenda=null;
/* jl174RememberAgenda → live.js */
/* jl174LiveNav → live.js */
setInterval(()=>{if(!document.hidden)jl174LiveNav()},1000);

// JOJO 1.7.5 — community feedback and exact duplicate warnings.
var jl175VoteBusy=false,jl175VoteError='';
/* jl175Duplicate → live.js */
/* jl175DrawRating → live.js */
/* jl175Vote → live.js */

// JOJO 1.7.6 — display controls for existing authorized embedded pages.
/* jl176FrameControls → live.js */
/* JOJO 1.8 — community metadata and shared reviews. No changes to video sources. */
const JC={event:null,meta:null,profile:null,rank:[],busy:false,ratings:new Map(),lastSummary:'',watch:new Map(),pending:null,session:null};
/* jcButton → community.js */
/* jcField → community.js */
/* jcSelect → community.js */
/* jcCheck → community.js */
/* jcDialog → community.js */
/* jcError → community.js */
/* jcMeta → community.js */
/* jcFmt → community.js */
/* jcScore → community.js */
/* jcCall → community.js */
/* jcReviewControl → community.js */
/* jcOpenEvent → community.js */
/* jcShowEvent → community.js */
/* jcEditCard → community.js */
/* jcRatingBadge → community.js */
let jcSummaryTimer;/* jcRefreshSummaries → community.js */
const jc182Critic=[
 {label:'Kazuchika Okada vs. Kenny Omega',title:'Dominion 6.9',company:'njpw',date:'2018-06-09',stars:7,match:/\bdominion\b/,source:'https://www.iwnerd.com/dave-meltzer-star-ratings-njpw-dominion-2018/'},
 {label:'Bryan Danielson vs. Will Ospreay',title:'Dynasty',company:'aew',date:'2024-04-21',stars:6.5,match:/\bdynasty\b/,source:'https://www.webisjericho.com/dave-meltzers-star-rating-for-will-ospreay-vs-bryan-danielson-has-been-confirmed/'},
 {label:'Kenny Omega vs. Will Ospreay',title:'Wrestle Kingdom 17',company:'njpw',date:'2023-01-04',stars:6.25,match:/\bwrestle kingdom (?:17|xvii)\b/,source:'https://itrwrestling.com/news/dave-meltzer-wrestle-kingdom-17-ratings/'},
 {label:'Kenny Omega vs. Kazuchika Okada',title:'Dominion 6.11',company:'njpw',date:'2017-06-11',stars:6.25,match:/\bdominion\b/,source:'https://www.iwnerd.com/kenny-omega-matches-meltzer-star-ratings/'},
 {label:'Kenny Omega vs. Will Ospreay',title:'Forbidden Door',company:'aew',date:'2023-06-25',stars:6,match:/\bforbidden door\b/,source:'https://www.f4wonline.com/news/aew/every-will-ospreay-match-ranked-5-stars-dave-meltzer/',photo:'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/88/Will_Ospreay_v_Kenny_Omega%2C_AEW_Forbidden_Door_2023%2C_2023-06-25_02.jpg/960px-Will_Ospreay_v_Kenny_Omega%2C_AEW_Forbidden_Door_2023%2C_2023-06-25_02.jpg',credit:'Crisco 1492 · CC BY-SA 4.0',photoSource:'https://commons.wikimedia.org/wiki/File:Will_Ospreay_v_Kenny_Omega,_AEW_Forbidden_Door_2023,_2023-06-25_02.jpg'},
 {label:'Shingo Takagi vs. Will Ospreay',title:'Wrestling Dontaku',company:'njpw',date:'2021-05-04',stars:6,match:/\bwrestling dontaku\b/,source:'https://itrwrestling.com/news/will-ospreay-and-shingo-takagi-given-six-stars-by-dave-meltzer/'}
];
/* jc182Ref → community.js */
/* jc182FindCritic → community.js */
/* jc182Meltzer → community.js */
/* jcRank → community.js */
/* jcProfileOpen → community.js */
/* jcProfileDraw → community.js */
/* jcProfileEdit → community.js */
/* jcExport → community.js */
/* jcSyncCatalogue → community.js */
/* jcAdmin → community.js */
const jcGifCategories=['WWE','AEW','TNA','NJPW','WCW','ECW','Reações','Memes','Comemorações'];
/* jcGifMessage → community.js */
/* jcGifPicker → community.js */
/* jcAttachChat → community.js */
/* jcMeasure → community.js */
/* jcFlushWatch → community.js */
const jcOriginalMeasure=jl17Measure;

/* jc181PlayerLayout → community.js */
/* jcReportSource → community.js */
/* jc181CardsAdmin → community.js */

/* jcInit → community.js */

var started=false;
let share1927=null;
function start(){if(!started){let restore='';try{restore=sessionStorage.getItem(jojoPrivateKey('jc197_last_view'))||''}catch{};started=true;init();jojoInitMembers();stInit();share1927=installShare(__jojoRuntime,__jojo_community.jc193OpenVideo);mountAdmin1937(__jojoRuntime);if(restore==='ranking'&&!incomingLink())stNavigate('ranking')}$('gate').hidden=true;document.body.style.overflow='';$('search').focus();let roomResume=false;try{roomResume=!!sessionStorage.getItem(jojoPrivateKey('rc11_room_resume'))}catch{};if(incomingLink()||roomResume)share1927?.openIncoming();else if(!jojoPrefs.saved&&!$('jojoPrefs').open)jojoOpenPrefs()}
function lock(){jojoLogout()}
const bindGate=(id,event,handler)=>{const node=$(id);if(node)node.addEventListener(event,handler);};
bindGate('gateForm','submit',async function(e){e.preventDefault();var input=$('gatePassword'),button=$('gateSubmit');if(!input||!button)return;button.disabled=true;txt($('gateError'),'Verificando na Oracle…');try{var d=await jojoAccount('login',{code:input.value.trim()});input.value='';await jojoStartAccount(d)}catch(err){txt($('gateError'),err.message||'Não foi possível entrar')}finally{button.disabled=false}});
bindGate('gateShowRegister','click',function(){const login=$('gateForm'),register=$('gateRegisterForm'),error=$('gateError');if(!login||!register)return;login.hidden=true;register.hidden=false;if(error)error.textContent='';$('gateRegisterName')?.focus()});
bindGate('gateBackLogin','click',function(){const register=$('gateRegisterForm'),login=$('gateForm'),error=$('gateError');if(!register||!login)return;register.hidden=true;login.hidden=false;if(error)error.textContent='';$('gatePassword')?.focus()});
bindGate('gateRegisterForm','submit',async function(e){e.preventDefault();var button=$('gateRegisterSubmit'),name=$('gateRegisterName'),referral=$('gateReferralCode'),password=$('gateRegisterPassword'),form=$('gateRegisterForm');if(!button||!name||!referral||!password||!form)return;button.disabled=true;txt($('gateRegisterError')||$('gateError'),'Validando convite e criando sua conta na Oracle…');try{var d=await jojoAccount('register',{name:name.value,referralCode:referral.value.trim(),code:password.value});form.reset();await jojoStartAccount(d)}catch(err){txt($('gateRegisterError')||$('gateError'),err.message||'Não foi possível criar a conta')}finally{button.disabled=false}});
// Preserve the Library session across JOJO WATCH round-trips.
async function jojoCompleteWatchLogin(){
  let pending=null;
  try{pending=JSON.parse(sessionStorage.getItem('jojo_watch_login_pending_v1')||'null')}catch(e){}
  if(!pending||!jojoMemberSession?.token)return false;
  if(!Number.isFinite(Number(pending.createdAt))||Date.now()-Number(pending.createdAt)>10*60*1000){sessionStorage.removeItem('jojo_watch_login_pending_v1');return false;}
  const response=await fetch('https://jojovendas.vercel.app/api/ppv/library/watch/login-ticket',{method:'POST',mode:'cors',credentials:'omit',cache:'no-store',headers:{'Authorization':'Bearer '+jojoMemberSession.token,'Content-Type':'application/json'},body:JSON.stringify({event_tokens:pending.tokens})});
  const data=await response.json().catch(()=>({success:false,message:'Resposta inválida da JOJOVendas.'}));
  if(!response.ok||!data.success||!data.url)throw Error(data.message||'Não foi possível abrir o JOJO WATCH.');
  sessionStorage.removeItem('jojo_watch_login_pending_v1');
  location.replace(data.url);
  return true;
}
__jojoRuntime.jojoCompleteWatchLogin=jojoCompleteWatchLogin;
async function jojoConsumeWatchLogin(){
  const params=new URLSearchParams(location.hash.replace(/^#/,''));
  const raw=params.get('jojo-watch-login');
  if(!raw)return;
  history.replaceState(null,'',location.pathname+location.search);
  const pair=raw.split('.');
  if(pair.length!==2||! /^[a-f0-9]{16}$/.test(pair[0])||! /^[A-Za-z0-9_-]{20,64}$/.test(pair[1])){txt($('gateError'),'Endereço de retorno do JOJO WATCH inválido.');return;}
  try{sessionStorage.setItem('jojo_watch_login_pending_v1',JSON.stringify({tokens:raw,createdAt:Date.now()}))}catch(e){txt($('gateError'),'Não foi possível guardar o retorno do JOJO WATCH nesta aba.');}
}
async function jojoConsumeWatchReturn(){
  const params=new URLSearchParams(location.hash.replace(/^#/,''));
  const ticket=params.get('jojo-watch-return');
  if(!ticket)return false;
  history.replaceState(null,'',location.pathname+location.search);
  try{sessionStorage.removeItem('jojo_watch_login_pending_v1')}catch(e){}
  txt($('gateError'),'Restaurando sua sessão segura do JOJO WATCH…');
  try{
    const response=await fetch('https://jojovendas.vercel.app/api/ppv/library/return-redeem',{method:'POST',mode:'cors',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({ticket})});
    const data=await response.json().catch(()=>({success:false,message:'Resposta inválida da JOJOVendas.'}));
    if(!response.ok||!data.success||!data.token||!data.member)throw Error(data.message||'O link de retorno expirou. Entre novamente na JOJO Library.');
    await jojoStartAccount(data);
    return true;
  }catch(error){txt($('gateError'),error.message||'Não foi possível restaurar sua sessão. Entre novamente.');return false;}
}
;(async function(){document.body.style.overflow='hidden';await jojoConsumeWatchLogin();if(await jojoConsumeWatchReturn())return;var candidates=[];for(var store of [sessionStorage,localStorage]){try{var saved=JSON.parse(store.getItem(jojoSessionKey)||'null');if(saved&&/^jm1_[A-Za-z0-9_-]{43}$/.test(saved.token||'')&&Number(saved.expiresAt)>Date.now()&&!candidates.some(x=>x.token===saved.token))candidates.push(saved)}catch(e){}}candidates.sort((a,b)=>Number(b.expiresAt)-Number(a.expiresAt));for(var saved of candidates){jojoMemberSession=saved;try{var d=await jojoAccount('me');await jojoStartAccount(d);return}catch(e){if(e.status===401||e.status===403)continue;txt($('gateError'),'Não foi possível verificar sua sessão por falha de conexão. Sua sessão salva foi preservada; tente novamente sem sair da conta.');$('gatePassword').focus();return}}jojoMemberSession=null;$('gatePassword').focus()})();

})();
