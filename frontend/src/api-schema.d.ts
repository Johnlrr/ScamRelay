export interface paths {
    "/v1/incidents/analyze": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Phân tích đoạn chat, khoanh vùng ví
         * @description Nhận đoạn chat (đã che PII ở server), trả 3 việc cần làm và chính sách khoanh vùng. Follow-up: gửi `incident_id` + `followup_text` (chỉ nâng mức, không hạ).
         */
        post: operations["analyze_v1_incidents_analyze_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/fraudops/incidents": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Hàng đợi sự cố đã đồng ý chia sẻ */
        get: operations["list_incidents_v1_fraudops_incidents_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/fraudops/incidents/{incident_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Chi tiết sự cố */
        get: operations["get_incident_v1_fraudops_incidents__incident_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/fraudops/rules/compile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * AI biên dịch RelayRule từ sự cố đã đồng ý
         * @description LLM → validator → assembler. Đạt: luật version 1 ở `SHADOW_LOG`. Không đạt: `DRAFT_INVALID` kèm lỗi. LLM lỗi/429: dùng output thật đã lưu (`CACHED_FALLBACK`, `degraded`).
         */
        post: operations["compile_rule_route_v1_fraudops_rules_compile_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/fraudops/rules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Danh sách luật */
        get: operations["list_rules_v1_fraudops_rules_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/fraudops/rules/{rule_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Chi tiết luật */
        get: operations["get_rule_v1_fraudops_rules__rule_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/fraudops/rules/{rule_id}/stats": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Bảng theo dõi luật (có thể có)
         * @description Số lần hỏi, số lần người dùng tự chọn từng nhãn ý nghĩa, số lần khớp khi còn SHADOW_LOG, số báo nhầm. `suggest_upgrade` chỉ là gợi ý cho chuyên viên, **không tự nâng giai đoạn**.
         */
        get: operations["get_rule_stats_v1_fraudops_rules__rule_id__stats_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/fraudops/rules/{rule_id}/draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Chuyên viên sửa bản nháp
         * @description Chỉ khi stage là `DRAFT_INVALID`/`SHADOW_LOG`. Chạy lại validator, tăng version, `edited_by_human = true`, hủy kết quả regression cũ.
         */
        put: operations["edit_draft_v1_fraudops_rules__rule_id__draft_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/fraudops/rules/{rule_id}/regression-test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Kiểm thử hồi quy trên tập sạch và biến thể
         * @description Chạy đúng hàm `layer1_match` của gateway trên ≥ 200 giao dịch sạch. `flags_by_anchor` cho biết câu mẫu nào gây khớp nhầm.
         */
        post: operations["regression_test_v1_fraudops_rules__rule_id__regression_test_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/fraudops/rules/{rule_id}/fix-suggestions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Đề xuất cách sửa luật, đã kiểm thử sẵn
         * @description Khi kiểm thử hồi quy của phiên bản hiện tại còn khớp nhầm: tối đa 3 phương án (thêm cụm loại trừ chỉ áp với người nhận quen, bỏ câu mẫu gây nhầm), mỗi phương án đã dựng và kiểm thử trên bản sao. Tất định, không gọi LLM, không ghi DB. Chuyên viên chọn bằng `PUT /rules/{id}/draft` với `draft` của phương án, rồi chạy lại kiểm thử và tự duyệt.
         */
        post: operations["fix_suggestions_v1_fraudops_rules__rule_id__fix_suggestions_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/fraudops/rules/{rule_id}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Duyệt luật vào gateway */
        post: operations["approve_v1_fraudops_rules__rule_id__approve_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/fraudops/rules/{rule_id}/rollback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Thu hồi luật (1 chạm) */
        post: operations["rollback_v1_fraudops_rules__rule_id__rollback_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/gateway/evaluate-transfer": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Chấm giao dịch: baseline và ScamRelay
         * @description Mọi tín hiệu do server tự suy ra. Trả `FINAL` kèm quyết định, hoặc `CHALLENGE_JIT` kèm câu hỏi mục đích (không có nhãn ý nghĩa). `baseline` là quyết định của lớp đối tác.
         */
        post: operations["evaluate_transfer_v1_gateway_evaluate_transfer_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/gateway/submit-challenge": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Nhận lựa chọn mục đích
         * @description Claim nguyên tử (dùng 1 lần, hạn 5 phút), kiểm tra lại ví, StagePolicy, lấy mức nghiêm nhất với mức sàn, ghi sổ và biên lai.
         */
        post: operations["submit_challenge_v1_gateway_submit_challenge_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/gateway/feedback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Báo nhầm (luật hỏi hoặc chặn nhầm)
         * @description Ghi `rule_event FP_REPORTED` cho luật đã khớp giao dịch; FraudOps thấy trong `/rules/{id}/stats`. Không thay đổi quyết định hay giai đoạn luật. Mỗi giao dịch đếm 1 lần.
         */
        post: operations["feedback_v1_gateway_feedback_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Đăng nhập tài khoản giám khảo */
        post: operations["login_v1_auth_login_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/wallets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Ví sandbox của workspace
         * @description Kèm `protective_hold_notice` khi có kích hoạt hộ hoặc khoanh vùng đang bật.
         */
        get: operations["list_wallets_v1_wallets_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/wallets/{wallet_id}/transactions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Lịch sử giao dịch */
        get: operations["list_transactions_v1_wallets__wallet_id__transactions_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/demo/reset": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Xóa dữ liệu workspace và seed lại */
        post: operations["demo_reset_v1_demo_reset_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/demo/fast-forward-holds": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Giải phóng ngay các giao dịch HOLD_15M (chỉ HOLD_15M) */
        post: operations["fast_forward_v1_demo_fast_forward_holds_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/healthz": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Kiểm tra sức khỏe */
        get: operations["healthz_healthz_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/features": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Công tắc tính năng tác tử */
        get: operations["features_v1_features_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/cases": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Danh sách hồ sơ (mới nhất trước) */
        get: operations["list_cases_v1_cases_get"];
        put?: never;
        /** Mở hồ sơ từ báo cáo, chạy tác tử nền */
        post: operations["create_case_v1_cases_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/cases/{case_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Chi tiết hồ sơ và lượt chạy tác tử */
        get: operations["get_case_v1_cases__case_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/cases/{case_id}/decision": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Chuyên viên quyết định hồ sơ */
        post: operations["decide_v1_cases__case_id__decision_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/fraudops/overview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Tổng quan hồ sơ và lượt chạy tác tử */
        get: operations["overview_v1_fraudops_overview_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/risk/assess": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Đánh giá rủi ro trước khi chuyển
         * @description Không tạo giao dịch, không đổi quyết định gateway. Người dùng tự chọn tiếp tục hay hủy.
         */
        post: operations["risk_assess_v1_risk_assess_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** AccountView */
        AccountView: {
            /** Id */
            id: string;
            /** Display Name */
            display_name: string;
            /** Age Days */
            age_days: number;
            /** Is Verified Biller */
            is_verified_biller: boolean;
        };
        /**
         * ActionCard
         * @description Một việc cần làm. Kênh liên hệ CHỈ lấy từ action_registry.json đã kiểm chứng.
         */
        ActionCard: {
            /** Id */
            id: string;
            /** Title Vi */
            title_vi: string;
            /** Detail Vi */
            detail_vi?: string | null;
            /** Contact Type */
            contact_type?: ("tel" | "url") | null;
            /** Contact Value */
            contact_value?: string | null;
            /** Source Url */
            source_url?: string | null;
            /**
             * Verified
             * @default false
             */
            verified: boolean;
        };
        /**
         * ActivationClock
         * @description Đồng hồ 2 mốc (SPEC §7.2f).
         */
        ActivationClock: {
            /** Ai Seconds */
            ai_seconds: number;
            /** Human Seconds */
            human_seconds: number;
            /** Report To Live Seconds */
            report_to_live_seconds: number | null;
        };
        /** AgentRunView */
        AgentRunView: {
            /** Run Id */
            run_id: string;
            /**
             * Status
             * @enum {string}
             */
            status: "RUNNING" | "DONE" | "FAILED" | "BUDGET_EXHAUSTED";
            /** Steps */
            steps: components["schemas"]["AgentStep"][];
            /** Llm Calls */
            llm_calls: number;
            /**
             * Started At
             * Format: date-time
             */
            started_at: string;
            /** Finished At */
            finished_at: string | null;
        };
        /** AgentStep */
        AgentStep: {
            /** Seq */
            seq: number;
            /**
             * Agent
             * @enum {string}
             */
            agent: "RISK" | "INVESTIGATION" | "DEFENSE" | "ORCHESTRATOR";
            /** Node */
            node: string;
            /**
             * Kind
             * @enum {string}
             */
            kind: "TOOL" | "LLM" | "DECISION" | "HUMAN";
            /**
             * Status
             * @enum {string}
             */
            status: "OK" | "SKIPPED" | "FAILED";
            /** Summary Vi */
            summary_vi: string;
            /** Ms */
            ms: number;
            /**
             * At
             * Format: date-time
             */
            at: string;
            /**
             * Simulated
             * @default false
             */
            simulated: boolean;
        };
        /** AnalyzeRequest */
        AnalyzeRequest: {
            /**
             * Text
             * @default
             */
            text: string;
            /** Image Base64 */
            image_base64?: string | null;
            /**
             * Is Proxy
             * @default false
             */
            is_proxy: boolean;
            /** Protect Wallet Id */
            protect_wallet_id?: string | null;
            /**
             * Consent Handoff
             * @default false
             */
            consent_handoff: boolean;
            /** Followup Text */
            followup_text?: string | null;
            /** Incident Id */
            incident_id?: string | null;
        };
        /** AnalyzeResponse */
        AnalyzeResponse: {
            /** Incident Id */
            incident_id: string;
            /**
             * Mode
             * @enum {string}
             */
            mode: "MANIPULATION" | "COMPROMISE" | "UNCLEAR";
            /** Actions */
            actions: components["schemas"]["ActionCard"][];
            analysis: components["schemas"]["IncidentAnalysis"];
            /** Policy Summary Vi */
            policy_summary_vi: string;
            protective_hold?: components["schemas"]["ProtectiveHold"] | null;
            /** Consent Handoff */
            consent_handoff: boolean;
            /** Degraded */
            degraded: boolean;
        };
        /** AnsweredCounts */
        AnsweredCounts: {
            /**
             * Tactic Match
             * @default 0
             */
            TACTIC_MATCH: number;
            /**
             * Benign
             * @default 0
             */
            BENIGN: number;
            /**
             * Unclear
             * @default 0
             */
            UNCLEAR: number;
        };
        /** Approval */
        Approval: {
            /** By */
            by: string;
            /**
             * Stage
             * @enum {string}
             */
            stage: "DRAFT_INVALID" | "SHADOW_LOG" | "ASK_ONLY" | "ENFORCE_HOLD" | "ROLLED_BACK" | "EXPIRED";
            /**
             * At
             * Format: date-time
             */
            at: string;
            /** Override Reason */
            override_reason?: string | null;
        };
        /** ApproveRequest */
        ApproveRequest: {
            /**
             * Stage
             * @enum {string}
             */
            stage: "ASK_ONLY" | "ENFORCE_HOLD";
            /**
             * Ttl Hours
             * @default 24
             */
            ttl_hours: number;
            /** Override Reason */
            override_reason?: string | null;
        };
        /** ApproveResponse */
        ApproveResponse: {
            rule: components["schemas"]["RuleView"];
            clock: components["schemas"]["ActivationClock"];
        };
        /** BaselineView */
        BaselineView: {
            /**
             * Decision
             * @enum {string}
             */
            decision: "ALLOW" | "WARN" | "BLOCK";
            /** Risk Score */
            risk_score: number;
            /**
             * As Final
             * @enum {string}
             */
            as_final: "ALLOW" | "ALLOW_WITH_WARNING" | "HOLD_15M" | "STOP_AND_EXPLAIN" | "HOLD_UNTIL_VERIFIED" | "BLOCK";
        };
        /** CaseDecisionRequest */
        CaseDecisionRequest: {
            /**
             * Action
             * @enum {string}
             */
            action: "APPROVE" | "REJECT" | "REQUEST_INFO" | "REVISE";
            /**
             * Stage
             * @default ASK_ONLY
             * @enum {string}
             */
            stage: "ASK_ONLY" | "ENFORCE_HOLD";
            /**
             * Apply Fix
             * @default false
             */
            apply_fix: boolean;
            /**
             * Ttl Hours
             * @default 24
             */
            ttl_hours: number;
            /** Override Reason */
            override_reason?: string | null;
            /** Note Vi */
            note_vi?: string | null;
        };
        /** CaseDetail */
        CaseDetail: {
            /** Case Id */
            case_id: string;
            /** Source */
            source: string;
            /**
             * Status
             * @enum {string}
             */
            status: "NEW" | "INVESTIGATING" | "NEEDS_REVIEW" | "APPROVED" | "REJECTED" | "MORE_INFO" | "FAILED";
            /** Classification */
            classification: ("SUSPECTED_FRAUD" | "LIKELY_LEGIT" | "UNCERTAIN") | null;
            /** Novelty */
            novelty: ("KNOWN" | "EVOLUTION" | "NEW") | null;
            /** Title Vi */
            title_vi: string;
            /** Amount Vnd */
            amount_vnd: number | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Is Seed */
            is_seed: boolean;
            /** Incident Id */
            incident_id: string | null;
            /** Transaction Id */
            transaction_id: string | null;
            /** Evidence */
            evidence: {
                [key: string]: unknown;
            };
            analysis: components["schemas"]["IncidentAnalysis"] | null;
            /** Explanation Vi */
            explanation_vi: string;
            /** Missing Info Vi */
            missing_info_vi: string[];
            /** Related */
            related: components["schemas"]["RelatedItem"][];
            proposal: components["schemas"]["DefenseProposal"] | null;
            run: components["schemas"]["AgentRunView"] | null;
            /** Decisions */
            decisions: {
                [key: string]: unknown;
            }[];
        };
        /** CaseSummary */
        CaseSummary: {
            /** Case Id */
            case_id: string;
            /** Source */
            source: string;
            /**
             * Status
             * @enum {string}
             */
            status: "NEW" | "INVESTIGATING" | "NEEDS_REVIEW" | "APPROVED" | "REJECTED" | "MORE_INFO" | "FAILED";
            /** Classification */
            classification: ("SUSPECTED_FRAUD" | "LIKELY_LEGIT" | "UNCERTAIN") | null;
            /** Novelty */
            novelty: ("KNOWN" | "EVOLUTION" | "NEW") | null;
            /** Title Vi */
            title_vi: string;
            /** Amount Vnd */
            amount_vnd: number | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Is Seed */
            is_seed: boolean;
        };
        /** ChallengeOptionOut */
        ChallengeOptionOut: {
            /** Id */
            id: string;
            /** Label Vi */
            label_vi: string;
        };
        /** ChallengeOut */
        ChallengeOut: {
            /** Challenge Id */
            challenge_id: string;
            /** Question Vi */
            question_vi: string;
            /** Options */
            options: components["schemas"]["ChallengeOptionOut"][];
            /** Anti Coaching Notice Vi */
            anti_coaching_notice_vi: string;
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
            /** Context Notice Vi */
            context_notice_vi?: string | null;
        };
        /** CompileRequest */
        CompileRequest: {
            /** Incident Id */
            incident_id: string;
        };
        /** Condition */
        Condition: {
            /**
             * Field
             * @enum {string}
             */
            field: "transfer_note" | "amount_vnd" | "recipient_is_new" | "recipient_account_age_days" | "tx_count_10m" | "is_verified_biller" | "account_compromise_flag" | "partner_risk_score";
            /**
             * Op
             * @enum {string}
             */
            op: "EQ" | "LTE" | "GTE" | "SEMANTIC_MATCH" | "CONTAINS_ANY" | "NOT_CONTAINS_ANY";
            /** Value Int */
            value_int?: number | null;
            /** Value Bool */
            value_bool?: boolean | null;
            /** Value Str List */
            value_str_list?: string[] | null;
            /** Anchor Phrases */
            anchor_phrases?: string[] | null;
            /** Known Recipient Only */
            known_recipient_only?: string[] | null;
        };
        /** CreateCaseRequest */
        CreateCaseRequest: {
            /** Incident Id */
            incident_id: string;
            /** Transaction Id */
            transaction_id?: string | null;
            /**
             * Source
             * @default USER_REPORT
             * @enum {string}
             */
            source: "POST_TX_REPORT" | "USER_REPORT";
        };
        /** DefenseProposal */
        DefenseProposal: {
            /**
             * Action
             * @enum {string}
             */
            action: "REUSE" | "UPDATE" | "NEW_RULE" | "NONE";
            /** Rule Id */
            rule_id?: string | null;
            /** Based On Rule Id */
            based_on_rule_id?: string | null;
            /** Reason Vi */
            reason_vi: string;
            regression?: components["schemas"]["RegressionResult"] | null;
            regression_before?: components["schemas"]["RegressionResult"] | null;
            fix_applied?: components["schemas"]["FixSuggestion"] | null;
        };
        /** EvaluateResponse */
        EvaluateResponse: {
            /** Tx Id */
            tx_id: string;
            /**
             * Status
             * @enum {string}
             */
            status: "FINAL" | "CHALLENGE_JIT";
            /** Decision */
            decision: ("ALLOW" | "ALLOW_WITH_WARNING" | "HOLD_15M" | "STOP_AND_EXPLAIN" | "HOLD_UNTIL_VERIFIED" | "BLOCK") | null;
            challenge: components["schemas"]["ChallengeOut"] | null;
            baseline: components["schemas"]["BaselineView"];
            /** Reason Codes */
            reason_codes: string[];
            /** Matched Rule Id */
            matched_rule_id: string | null;
            /** Receipt Id */
            receipt_id: string | null;
            /** Message Vi */
            message_vi: string | null;
            /** Official Channels */
            official_channels: components["schemas"]["OfficialChannel"][];
            /** Retry After */
            retry_after: string | null;
            /** Rule Active For Seconds */
            rule_active_for_seconds: number | null;
        };
        /** Fact */
        Fact: {
            /** Text */
            text: string;
            /**
             * Provenance
             * @enum {string}
             */
            provenance: "OBSERVED_IN_EVIDENCE" | "USER_REPORTED" | "INFERRED" | "UNKNOWN";
        };
        /** FastForwardResponse */
        FastForwardResponse: {
            /** Released */
            released: number;
        };
        /** FeaturesResponse */
        FeaturesResponse: {
            /** Agent Cases */
            agent_cases: boolean;
            /** Risk Assess */
            risk_assess: boolean;
        };
        /** FeedbackRequest */
        FeedbackRequest: {
            /** Tx Id */
            tx_id: string;
            /**
             * Kind
             * @default FALSE_POSITIVE
             * @constant
             */
            kind: "FALSE_POSITIVE";
            /** Note */
            note?: string | null;
        };
        /** FeedbackResponse */
        FeedbackResponse: {
            /** Tx Id */
            tx_id: string;
            /** Rule Id */
            rule_id: string;
            /** Recorded */
            recorded: boolean;
            /** Message Vi */
            message_vi: string;
        };
        /**
         * FixSuggestion
         * @description Một phương án sửa luật đã dựng và kiểm thử sẵn trên bản sao (không ghi DB). Áp dụng bằng PUT draft.
         */
        FixSuggestion: {
            /** Id */
            id: string;
            /**
             * Kind
             * @enum {string}
             */
            kind: "ADD_EXCLUSIONS" | "REMOVE_ANCHORS";
            /** Title Vi */
            title_vi: string;
            /** Detail Vi */
            detail_vi: string;
            /**
             * Added Exclusions
             * @default []
             */
            added_exclusions: string[];
            /**
             * Removed Anchors
             * @default []
             */
            removed_anchors: string[];
            draft: components["schemas"]["RelayRuleDraft"];
            regression: components["schemas"]["RegressionResult"];
            /**
             * Recommended
             * @default false
             */
            recommended: boolean;
        };
        /** FixSuggestionsResponse */
        FixSuggestionsResponse: {
            /** Rule Id */
            rule_id: string;
            /** Rule Version */
            rule_version: number;
            /** Suggestions */
            suggestions: components["schemas"]["FixSuggestion"][];
            /** Seconds */
            seconds: number;
        };
        /** FlaggedExample */
        FlaggedExample: {
            /** Transfer Note */
            transfer_note: string;
            /** Amount Vnd */
            amount_vnd: number;
            /** Score */
            score: number;
            /** Top Anchor */
            top_anchor: string | null;
        };
        /** HTTPValidationError */
        HTTPValidationError: {
            /** Detail */
            detail?: components["schemas"]["ValidationError"][];
        };
        /** HealthResponse */
        HealthResponse: {
            /** Status */
            status: string;
            /** Db */
            db: boolean;
            /** Gemini Configured */
            gemini_configured: boolean;
            /** Registry Unverified */
            registry_unverified: string[];
            /** Llm Model */
            llm_model: string;
        };
        /** IncidentAnalysis */
        IncidentAnalysis: {
            /**
             * Tactic Family
             * @enum {string}
             */
            tactic_family: "FAKE_HKD_TAX_VERIFICATION" | "RECOVERY_FEE_SCAM" | "FAKE_SUPPORT_REMOTE_APP" | "IMPERSONATE_AUTHORITY" | "JOB_TASK_SCAM" | "OTHER_NEW";
            /** Tactic Slug */
            tactic_slug?: string | null;
            /** Tactic Summary Vi */
            tactic_summary_vi: string;
            /** Money Lost Vnd */
            money_lost_vnd?: number | null;
            /** Money Requested Vnd */
            money_requested_vnd?: number | null;
            /**
             * Otp Or Password Disclosed
             * @enum {string}
             */
            otp_or_password_disclosed: "YES" | "NO" | "UNKNOWN";
            /**
             * Remote App Installed
             * @enum {string}
             */
            remote_app_installed: "YES" | "NO" | "UNKNOWN";
            /** Facts */
            facts: components["schemas"]["Fact"][];
            /** Manipulation Cues */
            manipulation_cues: string[];
        };
        /** IncidentDetail */
        IncidentDetail: {
            /** Incident Id */
            incident_id: string;
            /**
             * Submitted At
             * Format: date-time
             */
            submitted_at: string;
            /** Is Proxy */
            is_proxy: boolean;
            /**
             * Mode
             * @enum {string}
             */
            mode: "MANIPULATION" | "COMPROMISE" | "UNCLEAR";
            /** Tactic Family */
            tactic_family: string;
            /** Tactic Summary Vi */
            tactic_summary_vi: string;
            /** Money Lost Vnd */
            money_lost_vnd: number | null;
            /** Money Requested Vnd */
            money_requested_vnd: number | null;
            /**
             * Otp Or Password Disclosed
             * @enum {string}
             */
            otp_or_password_disclosed: "YES" | "NO" | "UNKNOWN";
            /** Degraded */
            degraded: boolean;
            /** Rule Id */
            rule_id?: string | null;
            analysis: components["schemas"]["IncidentAnalysis"];
        };
        /** IncidentSummary */
        IncidentSummary: {
            /** Incident Id */
            incident_id: string;
            /**
             * Submitted At
             * Format: date-time
             */
            submitted_at: string;
            /** Is Proxy */
            is_proxy: boolean;
            /**
             * Mode
             * @enum {string}
             */
            mode: "MANIPULATION" | "COMPROMISE" | "UNCLEAR";
            /** Tactic Family */
            tactic_family: string;
            /** Tactic Summary Vi */
            tactic_summary_vi: string;
            /** Money Lost Vnd */
            money_lost_vnd: number | null;
            /** Money Requested Vnd */
            money_requested_vnd: number | null;
            /**
             * Otp Or Password Disclosed
             * @enum {string}
             */
            otp_or_password_disclosed: "YES" | "NO" | "UNKNOWN";
            /** Degraded */
            degraded: boolean;
            /** Rule Id */
            rule_id?: string | null;
        };
        /** JitQuestion */
        JitQuestion: {
            /** Question Vi */
            question_vi: string;
            /** Options */
            options: components["schemas"]["RuleOption"][];
            /** Tactic Alert Vi */
            tactic_alert_vi: string;
            /** Anti Coaching Notice Vi */
            anti_coaching_notice_vi: string;
        };
        /** Lifecycle */
        Lifecycle: {
            /**
             * Stage
             * @enum {string}
             */
            stage: "DRAFT_INVALID" | "SHADOW_LOG" | "ASK_ONLY" | "ENFORCE_HOLD" | "ROLLED_BACK" | "EXPIRED";
            /** Ttl Hours */
            ttl_hours: number;
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
            /** Corroboration Count */
            corroboration_count: number;
            /** Approvals */
            approvals: components["schemas"]["Approval"][];
            /** Benign Regression */
            benign_regression: {
                [key: string]: unknown;
            } | null;
            /** Variant Coverage */
            variant_coverage: {
                [key: string]: unknown;
            } | null;
            /** Edited By Human */
            edited_by_human: boolean;
        };
        /** LoginRequest */
        LoginRequest: {
            /** Username */
            username: string;
            /** Password */
            password: string;
        };
        /** LoginResponse */
        LoginResponse: {
            /** Access Token */
            access_token: string;
            /**
             * Token Type
             * @default bearer
             */
            token_type: string;
            /** Username */
            username: string;
            /** Workspace Id */
            workspace_id: string;
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
        };
        /** ObservableSignals */
        ObservableSignals: {
            /**
             * Match Mode
             * @default ALL
             * @constant
             */
            match_mode: "ALL";
            /** Conditions */
            conditions: components["schemas"]["Condition"][];
            /** Guard Conditions */
            guard_conditions: components["schemas"]["Condition"][];
            /** Normalize */
            normalize: string[];
            /** Threshold */
            threshold: number;
        };
        /**
         * OfficialChannel
         * @description Kênh chính thức lấy từ action_registry.json (chỉ mục đã kiểm chứng mới có contact).
         */
        OfficialChannel: {
            /** Id */
            id: string;
            /** Title Vi */
            title_vi: string;
            /** Contact Type */
            contact_type?: ("tel" | "url") | null;
            /** Contact Value */
            contact_value?: string | null;
            /** Source Url */
            source_url?: string | null;
        };
        /** OverviewResponse */
        OverviewResponse: {
            /** Cases By Classification */
            cases_by_classification: {
                [key: string]: number;
            };
            /** Cases By Status */
            cases_by_status: {
                [key: string]: number;
            };
            /** Active Rules */
            active_rules: number;
            /** Runs Last 24H */
            runs_last_24h: number;
            /** Llm Calls Last 24H */
            llm_calls_last_24h: number;
        };
        /** ProtectiveHold */
        ProtectiveHold: {
            /** Wallet Id */
            wallet_id: string;
            /** Wallet Label */
            wallet_label: string;
            /**
             * Mode
             * @enum {string}
             */
            mode: "MANIPULATION" | "COMPROMISE" | "UNCLEAR";
        };
        /** PurposeOption */
        PurposeOption: {
            /** Label Vi */
            label_vi: string;
            /**
             * Outcome
             * @enum {string}
             */
            outcome: "BENIGN" | "TACTIC_MATCH";
        };
        /** PurposeQuestion */
        PurposeQuestion: {
            /** Question Vi */
            question_vi: string;
            /** Options */
            options: components["schemas"]["PurposeOption"][];
            /** Tactic Alert Vi */
            tactic_alert_vi: string;
        };
        /** RegressionResult */
        RegressionResult: {
            /** Rule Version */
            rule_version: number;
            /** Benign Checked */
            benign_checked: number;
            /** Benign Flagged */
            benign_flagged: number;
            /** Flagged Examples */
            flagged_examples: components["schemas"]["FlaggedExample"][];
            /** Flags By Anchor */
            flags_by_anchor: {
                [key: string]: number;
            };
            /** Variants Checked */
            variants_checked: number;
            /** Variants Triggered */
            variants_triggered: number;
            /** Variants Missed */
            variants_missed: string[];
            /** Seconds */
            seconds: number;
            /** Degraded */
            degraded: boolean;
        };
        /** RelatedItem */
        RelatedItem: {
            /**
             * Kind
             * @enum {string}
             */
            kind: "INCIDENT" | "RULE";
            /** Id */
            id: string;
            /** Title Vi */
            title_vi: string;
            /** Score */
            score: number;
            /**
             * Method
             * @enum {string}
             */
            method: "EMBEDDING" | "TRIGRAM" | "FAMILY";
            /** Rule Stage */
            rule_stage?: string | null;
        };
        /** RelayRule */
        RelayRule: {
            /** Rule Id */
            rule_id: string;
            /** Version */
            version: number;
            /** Source Incident Id */
            source_incident_id: string;
            /**
             * Target Scope
             * @default TACTIC_PATTERN
             * @constant
             */
            target_scope: "TACTIC_PATTERN";
            /** Tactic Family */
            tactic_family: string;
            lifecycle: components["schemas"]["Lifecycle"];
            observable_signals: components["schemas"]["ObservableSignals"];
            /** Behavior Hints */
            behavior_hints: components["schemas"]["Condition"][];
            jit_purpose_question: components["schemas"]["JitQuestion"];
            /** Variants */
            variants: components["schemas"]["StructuredVariant"][];
        };
        /** RelayRuleDraft */
        RelayRuleDraft: {
            /** Tactic Family */
            tactic_family: string;
            /**
             * Match Mode
             * @default ALL
             * @constant
             */
            match_mode: "ALL";
            /** Conditions */
            conditions: components["schemas"]["Condition"][];
            /**
             * Behavior Hints
             * @default []
             */
            behavior_hints: components["schemas"]["Condition"][];
            purpose_question: components["schemas"]["PurposeQuestion"];
            /** Variants */
            variants: components["schemas"]["StructuredVariant"][];
        };
        /** ResetResponse */
        ResetResponse: {
            /** Workspace Id */
            workspace_id: string;
            /**
             * Reset At
             * Format: date-time
             */
            reset_at: string;
        };
        /** RiskAssessRequest */
        RiskAssessRequest: {
            /** Wallet Id */
            wallet_id: string;
            /** To Account Id */
            to_account_id: string;
            /** Amount Vnd */
            amount_vnd: number;
            /**
             * Transfer Note
             * @default
             */
            transfer_note: string;
            /** Context Text */
            context_text?: string | null;
            /** Image Base64 */
            image_base64?: string | null;
        };
        /** RiskAssessResponse */
        RiskAssessResponse: {
            /**
             * Path
             * @enum {string}
             */
            path: "KNOWN_RULE" | "SIMILAR_CASE" | "NOVEL" | "NO_SIGNAL";
            /**
             * Classification
             * @enum {string}
             */
            classification: "SUSPECTED_FRAUD" | "LIKELY_LEGIT" | "UNCERTAIN";
            /** Explanation Vi */
            explanation_vi: string;
            /** Matched Rule Id */
            matched_rule_id?: string | null;
            /**
             * Related
             * @default []
             */
            related: components["schemas"]["RelatedItem"][];
            /** Case Id */
            case_id?: string | null;
            /**
             * Steps
             * @default []
             */
            steps: components["schemas"]["AgentStep"][];
            /**
             * Llm Calls
             * @default 0
             */
            llm_calls: number;
            /**
             * Degraded
             * @default false
             */
            degraded: boolean;
        };
        /** RuleOption */
        RuleOption: {
            /** Id */
            id: string;
            /** Label Vi */
            label_vi: string;
            /**
             * Outcome
             * @enum {string}
             */
            outcome: "BENIGN" | "TACTIC_MATCH" | "UNCLEAR";
        };
        /** RuleStats */
        RuleStats: {
            /** Rule Id */
            rule_id: string;
            /** Stage */
            stage: string;
            /** Asked */
            asked: number;
            answered: components["schemas"]["AnsweredCounts"];
            /** Shadow Hits */
            shadow_hits: number;
            /** Fp Reports */
            fp_reports: number;
            /** Last Hit At */
            last_hit_at: string | null;
            /** Suggest Upgrade */
            suggest_upgrade: boolean;
            /** Suggest Upgrade Reason Vi */
            suggest_upgrade_reason_vi: string | null;
        };
        /** RuleSummary */
        RuleSummary: {
            /** Rule Id */
            rule_id: string;
            /** Version */
            version: number;
            /**
             * Stage
             * @enum {string}
             */
            stage: "DRAFT_INVALID" | "SHADOW_LOG" | "ASK_ONLY" | "ENFORCE_HOLD" | "ROLLED_BACK" | "EXPIRED";
            /** Tactic Family */
            tactic_family: string;
            /** Source Incident Id */
            source_incident_id: string;
            /** Edited By Human */
            edited_by_human: boolean;
            /** Expires At */
            expires_at: string | null;
            /** Activated At */
            activated_at: string | null;
            /** Benign Flagged */
            benign_flagged?: number | null;
        };
        /**
         * RuleView
         * @description Trạng thái đầy đủ của một luật cho màn /ops.
         */
        RuleView: {
            /** Rule Id */
            rule_id: string;
            /** Version */
            version: number;
            /**
             * Stage
             * @enum {string}
             */
            stage: "DRAFT_INVALID" | "SHADOW_LOG" | "ASK_ONLY" | "ENFORCE_HOLD" | "ROLLED_BACK" | "EXPIRED";
            /** Source Incident Id */
            source_incident_id: string;
            /** Tactic Family */
            tactic_family: string;
            rule: components["schemas"]["RelayRule"] | null;
            draft: components["schemas"]["RelayRuleDraft"] | null;
            validation: components["schemas"]["ValidationResult"] | null;
            regression: components["schemas"]["RegressionResult"] | null;
            /** Source */
            source: ("LLM" | "CACHED_FALLBACK") | null;
            /** Degraded */
            degraded: boolean;
            /** Edited By Human */
            edited_by_human: boolean;
            /** Corroboration Count */
            corroboration_count: number;
            /** Ttl Hours */
            ttl_hours: number;
            /** Expires At */
            expires_at: string | null;
            /** Activated At */
            activated_at: string | null;
            /** Compile Requested At */
            compile_requested_at: string | null;
            /** Ai Seconds */
            ai_seconds: number;
        };
        /** StructuredVariant */
        StructuredVariant: {
            /** Transfer Note */
            transfer_note: string;
            /** Amount Vnd */
            amount_vnd: number;
            /** Manipulation Intent */
            manipulation_intent: string;
        };
        /** SubmitChallengeRequest */
        SubmitChallengeRequest: {
            /** Challenge Id */
            challenge_id: string;
            /** Option Id */
            option_id: string;
        };
        /** SubmitChallengeResponse */
        SubmitChallengeResponse: {
            /** Tx Id */
            tx_id: string;
            /**
             * Decision
             * @enum {string}
             */
            decision: "ALLOW" | "ALLOW_WITH_WARNING" | "HOLD_15M" | "STOP_AND_EXPLAIN" | "HOLD_UNTIL_VERIFIED" | "BLOCK";
            /** Reason Codes */
            reason_codes: string[];
            /** Receipt Id */
            receipt_id: string;
            /** Tactic Alert Vi */
            tactic_alert_vi: string | null;
            /** Message Vi */
            message_vi: string | null;
            /** Official Channels */
            official_channels: components["schemas"]["OfficialChannel"][];
            /** Retry After */
            retry_after: string | null;
        };
        /** TransactionView */
        TransactionView: {
            /** Id */
            id: string;
            /** Wallet Id */
            wallet_id: string;
            /** To Account Id */
            to_account_id: string;
            /** Amount Vnd */
            amount_vnd: number;
            /** Transfer Note */
            transfer_note: string;
            /**
             * Status
             * @enum {string}
             */
            status: "COMMITTED" | "HELD" | "STOPPED" | "BLOCKED" | "PENDING_CHALLENGE" | "EXPIRED";
            /** Decision */
            decision: ("ALLOW" | "ALLOW_WITH_WARNING" | "HOLD_15M" | "STOP_AND_EXPLAIN" | "HOLD_UNTIL_VERIFIED" | "BLOCK") | null;
            /** Reason Codes */
            reason_codes: string[];
            /** Partner Decision */
            partner_decision: ("ALLOW" | "WARN" | "BLOCK") | null;
            /** Partner Risk Score */
            partner_risk_score: number | null;
            /** Matched Rule Id */
            matched_rule_id: string | null;
            /** Receipt Id */
            receipt_id: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Release At */
            release_at: string | null;
            /** Retry After */
            retry_after: string | null;
        };
        /** TransferRequest */
        TransferRequest: {
            /** Wallet Id */
            wallet_id: string;
            /** To Account Id */
            to_account_id: string;
            /** Amount Vnd */
            amount_vnd: number;
            /**
             * Transfer Note
             * @default
             */
            transfer_note: string;
        };
        /** ValidationError */
        ValidationError: {
            /** Location */
            loc: (string | number)[];
            /** Message */
            msg: string;
            /** Error Type */
            type: string;
            /** Input */
            input?: unknown;
            /** Context */
            ctx?: Record<string, never>;
        };
        /** ValidationResult */
        ValidationResult: {
            /** Ok */
            ok: boolean;
            /**
             * Errors
             * @default []
             */
            errors: string[];
            /**
             * Warnings
             * @default []
             */
            warnings: string[];
            sanitized_draft?: components["schemas"]["RelayRuleDraft"] | null;
        };
        /**
         * WalletView
         * @description Không bao giờ trả cho luồng kích hoạt hộ (INV-11); chỉ /wallet của chủ ví.
         */
        WalletView: {
            /** Id */
            id: string;
            /** Label */
            label: string;
            /** Owner Name */
            owner_name: string;
            /** Balance Vnd */
            balance_vnd: number;
            /** Compromise Locked */
            compromise_locked: boolean;
            /** Protective Hold Notice */
            protective_hold_notice: string | null;
        };
        /** WalletsResponse */
        WalletsResponse: {
            /** Wallets */
            wallets: components["schemas"]["WalletView"][];
            /** Accounts */
            accounts: components["schemas"]["AccountView"][];
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    analyze_v1_incidents_analyze_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AnalyzeRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AnalyzeResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_incidents_v1_fraudops_incidents_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IncidentSummary"][];
                };
            };
        };
    };
    get_incident_v1_fraudops_incidents__incident_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                incident_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IncidentDetail"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    compile_rule_route_v1_fraudops_rules_compile_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CompileRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RuleView"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_rules_v1_fraudops_rules_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RuleSummary"][];
                };
            };
        };
    };
    get_rule_v1_fraudops_rules__rule_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                rule_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RuleView"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_rule_stats_v1_fraudops_rules__rule_id__stats_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                rule_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RuleStats"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    edit_draft_v1_fraudops_rules__rule_id__draft_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                rule_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RelayRuleDraft"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RuleView"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    regression_test_v1_fraudops_rules__rule_id__regression_test_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                rule_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RegressionResult"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    fix_suggestions_v1_fraudops_rules__rule_id__fix_suggestions_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                rule_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FixSuggestionsResponse"];
                };
            };
            /** @description RULE_NOT_EDITABLE / REGRESSION_REQUIRED */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    approve_v1_fraudops_rules__rule_id__approve_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                rule_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ApproveRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApproveResponse"];
                };
            };
            /** @description REGRESSION_REQUIRED / APPROVE_LOCKED / CORROBORATION_REQUIRED / INVALID_STAGE_TRANSITION */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    rollback_v1_fraudops_rules__rule_id__rollback_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                rule_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RuleView"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    evaluate_transfer_v1_gateway_evaluate_transfer_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TransferRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EvaluateResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    submit_challenge_v1_gateway_submit_challenge_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SubmitChallengeRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SubmitChallengeResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    feedback_v1_gateway_feedback_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FeedbackRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeedbackResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    login_v1_auth_login_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LoginRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_wallets_v1_wallets_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WalletsResponse"];
                };
            };
        };
    };
    list_transactions_v1_wallets__wallet_id__transactions_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                wallet_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TransactionView"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    demo_reset_v1_demo_reset_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResetResponse"];
                };
            };
        };
    };
    fast_forward_v1_demo_fast_forward_holds_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FastForwardResponse"];
                };
            };
        };
    };
    healthz_healthz_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HealthResponse"];
                };
            };
        };
    };
    features_v1_features_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeaturesResponse"];
                };
            };
        };
    };
    list_cases_v1_cases_get: {
        parameters: {
            query?: {
                classification?: string | null;
                status?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CaseSummary"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_case_v1_cases_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateCaseRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CaseDetail"];
                };
            };
            /** @description CONSENT_REQUIRED */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description INCIDENT_NOT_FOUND / TRANSACTION_NOT_FOUND */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description CASE_EXISTS */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
            /** @description AGENT_DISABLED */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    get_case_v1_cases__case_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                case_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CaseDetail"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    decide_v1_cases__case_id__decision_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                case_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CaseDecisionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CaseDetail"];
                };
            };
            /** @description CASE_NOT_READY / lỗi duyệt luật trả nguyên văn (APPROVE_LOCKED, REGRESSION_REQUIRED, CORROBORATION_REQUIRED, INVALID_STAGE_TRANSITION) */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    overview_v1_fraudops_overview_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OverviewResponse"];
                };
            };
        };
    };
    risk_assess_v1_risk_assess_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RiskAssessRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RiskAssessResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
}
